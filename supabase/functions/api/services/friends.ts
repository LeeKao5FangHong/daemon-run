// 好友系統（#228；09-friend/friend.md）。邏輯都在資料庫函式（supabase/migrations/…create_friends.sql），
// 這裡用使用者的 token 呼叫，函式以 auth.uid() 限定只能操作自己的資料，並把資料庫的錯誤轉成端點錯誤代碼。
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';

import { EndpointError, type EndpointErrorCode } from '../../_shared/errors.ts';
import type {
  BlockedUser,
  Friend,
  IncomingNudge,
  FriendRequest,
  FriendUidResponse,
  Invite,
  NudgeResult,
  ProfileDisplay,
  SendRequestResult,
  UidLookup,
} from '../../../../src/types/api/friends.ts';
import type { MyStatsResponse } from '../../../../src/types/api/friends.ts';

/** 資料庫函式丟的錯誤：P0404 找不到、22023 參數不合 */
function toEndpointError(error: PostgrestError): EndpointError | PostgrestError {
  if (error.code === 'P0404') return new EndpointError('not_found');
  if (error.code === '22023') return new EndpointError('invalid_request');
  return error;
}

async function call<T>(db: SupabaseClient, fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.rpc(fn, args);
  if (error) throw toEndpointError(error);
  return data as T;
}

const REDEEM_FAILURE_CODE: Record<string, EndpointErrorCode> = {
  invalid: 'invite_invalid',
  self: 'invite_self',
  already_friend: 'already_friend',
  blocked_by_me: 'blocked_by_me',
  full: 'friend_limit_reached',
  rate_limited: 'rate_limited',
};

export async function listFriends(db: SupabaseClient): Promise<{ items: Friend[] }> {
  return { items: await call<Friend[]>(db, 'friend_list') };
}

export async function listBlocked(db: SupabaseClient): Promise<{ items: BlockedUser[] }> {
  return { items: await call<BlockedUser[]>(db, 'friend_blocked_list') };
}

export async function getInvite(db: SupabaseClient): Promise<{ invite: Invite | null }> {
  return { invite: await call<Invite | null>(db, 'friend_invite_get') };
}

export const createInvite = (db: SupabaseClient) => call<Invite>(db, 'friend_invite_create');

export async function closeInvite(db: SupabaseClient): Promise<void> {
  await call(db, 'friend_invite_close');
}

/** 輸入邀請碼成為好友；失敗原因對應 invite_invalid 等錯誤碼（FR-FRND-02、03） */
export async function redeemInvite(db: SupabaseClient, code: string): Promise<Friend> {
  const result = await call<{ ok: true; friend: Friend } | { ok: false; reason: string }>(
    db,
    'friend_invite_redeem',
    { p_code: code },
  );
  if (result.ok) return result.friend;
  throw new EndpointError(REDEEM_FAILURE_CODE[result.reason] ?? 'invite_invalid');
}

type UidFailure = { ok: false; reason: string };

/** UID 檢查失敗的原因（同輸入邀請碼）；對方封鎖了我、UID 不存在都是 invalid，不洩漏原因 */
function failureOf(result: UidFailure): EndpointError {
  return new EndpointError(REDEEM_FAILURE_CODE[result.reason] ?? 'invite_invalid');
}

export async function getFriendUid(db: SupabaseClient): Promise<FriendUidResponse> {
  return { uid: await call<string>(db, 'friend_uid_get') };
}

/** 輸入或掃到 UID 後先預覽對方（還沒送出邀請） */
export async function lookupFriendUid(db: SupabaseClient, uid: string): Promise<UidLookup> {
  const result = await call<({ ok: true } & UidLookup) | UidFailure>(db, 'friend_uid_lookup', {
    p_uid: uid,
  });
  if (!result.ok) throw failureOf(result);
  return { preview: result.preview, relation: result.relation };
}

/** 送出好友邀請；對方已經邀請過我時直接成為好友 */
export async function sendFriendRequest(
  db: SupabaseClient,
  uid: string,
): Promise<{ result: SendRequestResult }> {
  const result = await call<{ ok: true; result: SendRequestResult } | UidFailure>(
    db,
    'friend_request_send',
    { p_uid: uid },
  );
  if (!result.ok) throw failureOf(result);
  return { result: result.result };
}

export async function listFriendRequests(db: SupabaseClient): Promise<{ items: FriendRequest[] }> {
  return { items: await call<FriendRequest[]>(db, 'friend_request_list') };
}

export async function acceptFriendRequest(db: SupabaseClient, id: string): Promise<Friend> {
  const result = await call<{ ok: true; friend: Friend } | UidFailure>(
    db,
    'friend_request_accept',
    { p_request_id: id },
  );
  if (!result.ok) throw failureOf(result);
  return result.friend;
}

export async function declineFriendRequest(db: SupabaseClient, id: string): Promise<void> {
  await call(db, 'friend_request_decline', { p_request_id: id });
}

export async function removeFriend(db: SupabaseClient, friendId: string): Promise<void> {
  await call(db, 'friend_remove', { p_friend_id: friendId });
}

export async function blockFriend(db: SupabaseClient, friendId: string): Promise<void> {
  await call(db, 'friend_block', { p_friend_id: friendId });
}

export async function unblockUser(db: SupabaseClient, userId: string): Promise<void> {
  await call(db, 'friend_unblock', { p_user_id: userId });
}

export async function setRemark(db: SupabaseClient, userId: string, remark: string): Promise<void> {
  await call(db, 'friend_set_remark', { p_user_id: userId, p_remark: remark });
}

export async function setFavorite(
  db: SupabaseClient,
  friendId: string,
  isFavorite: boolean,
): Promise<void> {
  await call(db, 'friend_set_favorite', { p_friend_id: friendId, p_is_favorite: isFavorite });
}

export async function nudgeFriend(db: SupabaseClient, friendId: string): Promise<NudgeResult> {
  return call<NudgeResult>(db, 'friend_nudge', { p_friend_id: friendId });
}

export async function takeIncomingNudges(db: SupabaseClient): Promise<{ items: IncomingNudge[] }> {
  return { items: await call<IncomingNudge[]>(db, 'friend_incoming_nudges_take') };
}

export const getMyDisplay = (db: SupabaseClient) => call<ProfileDisplay>(db, 'friend_display_get');

export const saveMyDisplay = (db: SupabaseClient, display: ProfileDisplay) =>
  call<ProfileDisplay>(db, 'friend_display_save', { p_display: display });

export const getMyStats = (db: SupabaseClient) => call<MyStatsResponse>(db, 'friend_my_stats');

/** 更新最後上線時間；失敗不影響請求本身 */
export function touchLastSeen(db: SupabaseClient): void {
  void Promise.resolve(db.rpc('touch_last_seen')).then(
    () => undefined,
    () => undefined,
  );
}

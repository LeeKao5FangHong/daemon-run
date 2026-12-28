import { ApiError } from '@/lib/apiError';
import { apiClient } from '@/lib/apiClient';
import {
  blockedListResponseSchema,
  friendListResponseSchema,
  friendRequestListResponseSchema,
  friendSchema,
  friendUidResponseSchema,
  incomingNudgesResponseSchema,
  inviteResponseSchema,
  inviteSchema,
  myStatsSchema,
  nudgeResponseSchema,
  profileDisplaySchema,
  sendRequestResponseSchema,
  uidLookupResponseSchema,
} from '@/types/api/friends';

import type { FriendApi } from './api';
import { FriendError, type FriendErrorCode } from './errors';

// 後端（#228）的錯誤代碼 → 畫面用的好友錯誤。沒列出的（網路、未登入…）原樣丟出 ApiError，
// 畫面顯示一般的失敗訊息
const FRIEND_ERROR: Partial<Record<string, FriendErrorCode>> = {
  invite_invalid: 'invalid',
  invite_self: 'self',
  already_friend: 'already_friend',
  blocked_by_me: 'blocked_by_me',
  friend_limit_reached: 'full',
  rate_limited: 'rate_limited',
  not_found: 'not_found',
};

async function withFriendErrors<T>(
  run: () => Promise<T>,
  extra: FriendErrorCode[] = [],
): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof ApiError) {
      const code = FRIEND_ERROR[error.code];
      if (code) throw new FriendError(code);
      // 備註超過 20 字：後端回 invalid_request
      if (error.code === 'invalid_request' && extra.includes('remark_too_long')) {
        throw new FriendError('remark_too_long');
      }
    }
    throw error;
  }
}

const enc = encodeURIComponent;

// 接 /api/v1/friends（docs/specs/09-friend/friend.md；後端 issue #228）
export const httpFriendApi: FriendApi = {
  async listFriends() {
    const { items } = await apiClient.get('/friends', { schema: friendListResponseSchema });
    return items;
  },
  async listBlocked() {
    const { items } = await apiClient.get('/friends/blocked', {
      schema: blockedListResponseSchema,
    });
    return items;
  },
  async getInvite() {
    const { invite } = await apiClient.get('/friends/invite', { schema: inviteResponseSchema });
    return invite;
  },
  createInvite: () => apiClient.post('/friends/invite', { schema: inviteSchema }),
  async closeInvite() {
    await apiClient.delete('/friends/invite');
  },
  redeemInvite: (code) =>
    withFriendErrors(() =>
      apiClient.post('/friends/redeem', { body: { code }, schema: friendSchema }),
    ),
  async getUid() {
    const { uid } = await apiClient.get('/friends/uid', { schema: friendUidResponseSchema });
    return uid;
  },
  lookupUid: (uid) =>
    withFriendErrors(() =>
      apiClient.post('/friends/uid/lookup', { body: { uid }, schema: uidLookupResponseSchema }),
    ),
  async sendRequest(uid) {
    const { result } = await withFriendErrors(() =>
      apiClient.post('/friends/requests', { body: { uid }, schema: sendRequestResponseSchema }),
    );
    return result;
  },
  async listRequests() {
    const { items } = await apiClient.get('/friends/requests', {
      schema: friendRequestListResponseSchema,
    });
    return items;
  },
  acceptRequest: (requestId) =>
    withFriendErrors(() =>
      apiClient.post(`/friends/requests/${enc(requestId)}/accept`, { schema: friendSchema }),
    ),
  async declineRequest(requestId) {
    await withFriendErrors(() => apiClient.delete(`/friends/requests/${enc(requestId)}`));
  },
  async removeFriend(friendId) {
    await withFriendErrors(() => apiClient.delete(`/friends/${enc(friendId)}`));
  },
  async blockFriend(friendId) {
    await withFriendErrors(() => apiClient.post(`/friends/${enc(friendId)}/block`));
  },
  async unblock(userId) {
    await withFriendErrors(() => apiClient.delete(`/friends/blocked/${enc(userId)}`));
  },
  async setFavorite(friendId, isFavorite) {
    await withFriendErrors(() =>
      apiClient.put(`/friends/${enc(friendId)}/favorite`, { body: { isFavorite } }),
    );
  },
  async saveRemark(friendId, remark) {
    await withFriendErrors(
      () => apiClient.put(`/friends/${enc(friendId)}/remark`, { body: { remark } }),
      ['remark_too_long'],
    );
  },
  async nudge(friendId) {
    const { result } = await withFriendErrors(() =>
      apiClient.post(`/friends/${enc(friendId)}/nudge`, { schema: nudgeResponseSchema }),
    );
    return result;
  },
  getMyDisplay: () => apiClient.get('/friends/me/display', { schema: profileDisplaySchema }),
  saveMyDisplay: (display) =>
    apiClient.put('/friends/me/display', { body: display, schema: profileDisplaySchema }),
  getMyStats: () => apiClient.get('/friends/me/stats', { schema: myStatsSchema }),
  async takeIncomingNudges() {
    const { items } = await apiClient.post('/friends/me/nudges/take', {
      schema: incomingNudgesResponseSchema,
    });
    return items;
  },
  async resetTestNudges() {
    await apiClient.delete('/test/nudges');
  },
};

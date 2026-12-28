import type {
  BlockedUser,
  Friend,
  FriendRequest,
  IncomingNudge,
  Invite,
  NudgeResult,
  ProfileDisplay,
  SendRequestResult,
  UidLookup,
} from '@/types/api/friends';
import type { ActivityType } from '@/types/enums';

import { httpFriendApi } from './api.http';

// 好友系統的 API（docs/specs/09-friend/friend.md）。失敗丟 FriendError。
export type FriendApi = {
  listFriends(): Promise<Friend[]>;
  listBlocked(): Promise<BlockedUser[]>;
  // 目前還有效的邀請碼；沒有或已過期是 null
  getInvite(): Promise<Invite | null>;
  // 產生新碼，舊碼立刻失效（FR-FRND-01）
  createInvite(): Promise<Invite>;
  // 提前關閉目前的邀請碼，之後輸入這個碼一律是「無效或已過期」
  closeInvite(): Promise<void>;
  // 輸入對方的碼，直接成為好友（FR-FRND-02）；失敗原因見 FriendError
  redeemInvite(code: string): Promise<Friend>;
  // 我的好友 UID（每人固定一組）
  getUid(): Promise<string>;
  // 重新產生 UID，舊的立刻失效
  // 輸入或掃到 UID 後先預覽對方（暱稱、造型、目前的關係），還不會送出邀請；失敗原因見 FriendError
  lookupUid(uid: string): Promise<UidLookup>;
  // 送出好友邀請，對方同意後才成為好友；對方已先邀請我時直接成為好友（friends）
  sendRequest(uid: string): Promise<SendRequestResult>;
  // 收到的好友邀請
  listRequests(): Promise<FriendRequest[]>;
  // 同意：成為雙向好友
  acceptRequest(requestId: string): Promise<Friend>;
  // 婉拒：不通知對方
  declineRequest(requestId: string): Promise<void>;
  removeFriend(friendId: string): Promise<void>;
  // 加入黑名單，同時移除好友（FR-FRND-13）
  blockFriend(friendId: string): Promise<void>;
  unblock(userId: string): Promise<void>;
  // 空字串代表刪除備註（FR-FRND-11）
  // 標成最愛或取消（暫定）
  setFavorite(friendId: string, isFavorite: boolean): Promise<void>;
  saveRemark(friendId: string, remark: string): Promise<void>;
  // 一天最多提醒同一位好友一次；其他情況一律回 sent，不洩漏對方的狀態（FR-FRND-21）
  nudge(friendId: string): Promise<NudgeResult>;
  getMyDisplay(): Promise<ProfileDisplay>;
  saveMyDisplay(display: ProfileDisplay): Promise<ProfileDisplay>;
  // 好友看到的自己的數值，編輯個人狀態時用來預覽
  getMyStats(): Promise<MyStats>;
  // 取走還沒顯示的提醒（提示小窗用）
  takeIncomingNudges(): Promise<IncomingNudge[]>;
  // 測試用（首頁「測試」鈕）：只有開了測試工具的環境（開發、驗證）有這支 API，正式環境會失敗
  // 重置催運動次數：今天可以再催同一位好友
  resetTestNudges(): Promise<void>;
};

export type MyStats = {
  outfitCount: number;
  badgeCount: number;
  activeDays: Record<ActivityType, number>;
};

// 接 /api/v1/friends（後端 #228）；範例實作 api.sample.ts 只給測試與沒有後端時的開發用
// （src/test/setup.ts 預設把測試替換成它）。用複本，測試替換 friendApi 的方法時，
// api.http.test.ts 測的 httpFriendApi 不受影響
export const friendApi: FriendApi = { ...httpFriendApi };

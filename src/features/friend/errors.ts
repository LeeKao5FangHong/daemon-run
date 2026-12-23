import type { RedeemFailure } from '@/types/api/friends';

// 好友 API 的失敗：使用邀請碼的原因（RedeemFailure）、對象不存在、備註太長
export type FriendErrorCode = RedeemFailure | 'not_found' | 'remark_too_long';

export class FriendError extends Error {
  readonly code: FriendErrorCode;

  constructor(code: FriendErrorCode) {
    super(code);
    this.name = 'FriendError';
    this.code = code;
  }
}

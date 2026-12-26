// 帳號管理 API 的介面（39-account-management design.md「帳號 API 放在 features/user 的 accountApi」）。
// Hook 只引用這個檔案，測試用 vi.spyOn(accountApi, …) 替換
import type { RequestDeletionResponse } from '@/types/api/account';
import type { ChangePasswordRequest } from '@/types/api/auth';

import { httpAccountApi } from './accountApi.http';

export type { ChangePasswordRequest, RequestDeletionResponse };

export type AccountApi = {
  /** 目前密碼錯誤時丟出 invalid_password；成功後其他裝置要重新登入（FR-ACC-01、NFR-ACC-02） */
  changePassword(input: ChangePasswordRequest): Promise<void>;
  /**
   * 進入 30 天待刪除期並登出所有裝置；密碼錯誤時丟出 invalid_password（FR-ACC-02）。
   * 沒有密碼的帳號不傳密碼，後端看 5 分鐘內是否重新用 Google 確認過，沒有時丟出 reauth_required（FR-ACC-11）
   */
  requestDeletion(password?: string): Promise<RequestDeletionResponse>;
  /** 待刪除期間取消刪除（FR-ACC-03） */
  cancelDeletion(): Promise<void>;
};

export const accountApi: AccountApi = httpAccountApi;

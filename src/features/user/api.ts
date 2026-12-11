// 會員資料 API 的介面（30-profile-preferences design.md「會員資料 API 透過 /api/v1/me/profile」）。
// Hook 只引用這個檔案，測試用 vi.spyOn(userApi, …) 替換
import type { Profile, UpdateProfileRequest } from '@/types/api/account';

import { httpUserApi } from './api.http';

export type { Profile, UpdateProfileRequest };

export type UserApi = {
  /** 自己的個人資料與偏好；還沒建立角色時丟出 profile_required */
  getProfile(): Promise<Profile>;
  /** 只送要改的欄位，回傳更新後的整筆資料（FR-PROF-01..06） */
  updateProfile(input: UpdateProfileRequest): Promise<Profile>;
};

export const userApi: UserApi = httpUserApi;

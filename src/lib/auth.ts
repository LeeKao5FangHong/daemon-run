// 登入服務的介面（react-patterns.md「API 與資料取得」5. 登入）。AuthProvider 與 useAuth 只引用這個檔案。
// 註冊、重寄驗證信、建立角色、忘記與重設密碼等 #64 對齊新規格後再加（28-email-auth tasks 5.1）。
import type { CurrentUser, LoginRequest } from '@/types/api/auth';

import { httpAuthService } from './auth.http';

export type { CurrentUser };

export interface AuthService {
  /** 信箱與密碼登入；失敗丟出 ApiError（invalid_credentials、account_locked 等） */
  login(input: LoginRequest): Promise<CurrentUser>;
  /** 登出這個裝置並清除 Cookie */
  logout(): Promise<void>;
  /** 目前登入的使用者；沒有登入時回傳 null */
  getCurrentUser(): Promise<CurrentUser | null>;
}

export const authService: AuthService = httpAuthService;

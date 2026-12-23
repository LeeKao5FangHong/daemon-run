// 登入服務的介面（react-patterns.md「API 與資料取得」5. 登入）。AuthProvider、useAuth 與註冊、忘記密碼頁只引用這個檔案。
import type { CreateProfileRequest, Profile } from '@/types/api/account';
import type {
  CurrentUser,
  LoginRequest,
  ResetPasswordRequest,
  SignupRequest,
  VerifyResetCodeRequest,
} from '@/types/api/auth';

import { httpAuthService } from './auth.http';

export type { CurrentUser };

export interface AuthService {
  /**
   * 信箱與密碼登入；失敗丟出 ApiError（invalid_credentials、email_not_verified、account_locked 等）。
   * input.captchaToken 是 TurnstileWidget 的驗證結果，沒通過時丟出 captcha_failed（NFR-AUTH-07）
   */
  login(input: LoginRequest): Promise<CurrentUser>;
  /** 登出這個裝置並清除 Cookie */
  logout(): Promise<void>;
  /** 目前登入的使用者；沒有登入時回傳 null */
  getCurrentUser(): Promise<CurrentUser | null>;

  /**
   * 註冊第一步：建立未驗證的帳號並寄驗證信，不登入（FR-AUTH-01、03）；信箱已驗證過時丟出 email_taken。
   * input.captchaToken 同 login
   */
  signup(input: SignupRequest): Promise<void>;
  /** 重寄驗證信；不論信箱是否存在都成功（FR-AUTH-03）。驗證沒通過時丟出 captcha_failed（NFR-AUTH-07） */
  resendSignup(email: string, captchaToken: string): Promise<void>;
  /** 驗證信連結中的 token_hash；成功後登入並回傳使用者（AC-AUTH-06） */
  verifyEmail(tokenHash: string): Promise<CurrentUser>;
  /** 註冊第二步：建立角色（FR-AUTH-02、13） */
  createProfile(input: CreateProfileRequest): Promise<Profile>;

  /**
   * 忘記密碼：寄 6 位數驗證碼；不論信箱是否註冊都成功（FR-AUTH-09、NFR-AUTH-02）。
   * 驗證沒通過時丟出 captcha_failed（NFR-AUTH-07）
   */
  forgotPassword(email: string, captchaToken: string): Promise<void>;
  /** 驗證驗證碼；輸錯丟出 code_invalid（帶 remainingAttempts），失效丟出 code_expired */
  verifyResetCode(input: VerifyResetCodeRequest): Promise<void>;
  /** 驗證碼通過後設定新密碼；授權過期丟出 code_expired（FR-AUTH-10） */
  resetPassword(input: ResetPasswordRequest): Promise<void>;
}

export const authService: AuthService = httpAuthService;

// /api/v1/auth 與帳號憑證的請求與回應（FR-AUTH、FR-ACC-01）。前後端共用。
// 登入憑證只放在 HttpOnly Cookie，回應本文不含 token（NFR-AUTH-04）。
import { z } from 'zod';

import { nicknameSchema } from './common.ts';

/** FR-AUTH-05：密碼至少 8 碼，且包含英文與數字 */
export const passwordSchema = z
  .string()
  .min(8)
  .regex(/[A-Za-z]/)
  .regex(/[0-9]/)
  .describe('至少 8 碼，且包含英文與數字');

export const currentUserSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  emailVerified: z.boolean(),
  hasProfile: z.boolean().describe('false 時要先完成建立角色（FR-AUTH-13）'),
  hasPassword: z
    .boolean()
    .describe(
      'false 時是只用 Google 登入的帳號：不顯示修改密碼，刪除帳號改用 Google 重新確認（FR-ACC-11）',
    ),
  googleLinked: z.boolean().describe('帳號設定顯示 Google 已連接（FR-AUTH-17）'),
});
export type CurrentUser = z.infer<typeof currentUserSchema>;

/** 註冊第一步（FR-AUTH-01）：建立未驗證的帳號並寄驗證信 */
export const signupRequestSchema = z.object({
  nickname: nicknameSchema,
  email: z.email(),
  password: passwordSchema,
});
export type SignupRequest = z.infer<typeof signupRequestSchema>;

export const signupResponseSchema = z.object({
  email: z.string().describe('驗證信寄到的信箱'),
});
export type SignupResponse = z.infer<typeof signupResponseSchema>;

export const resendSignupRequestSchema = z.object({ email: z.string().min(1) });
export type ResendSignupRequest = z.infer<typeof resendSignupRequestSchema>;

export const verifyEmailRequestSchema = z.object({
  tokenHash: z.string().min(1).describe('驗證信連結中的 token_hash'),
});
export type VerifyEmailRequest = z.infer<typeof verifyEmailRequestSchema>;

export const loginRequestSchema = z.object({
  email: z.string().min(1),
  password: z.string().min(1),
});
export type LoginRequest = z.infer<typeof loginRequestSchema>;

export const forgotPasswordRequestSchema = z.object({ email: z.string().min(1) });
export type ForgotPasswordRequest = z.infer<typeof forgotPasswordRequestSchema>;

/** FR-AUTH-09：6 位數驗證碼 */
export const verifyResetCodeRequestSchema = z.object({
  email: z.string().min(1),
  code: z
    .string()
    .regex(/^\d{6}$/)
    .describe('信中的 6 位數驗證碼'),
});
export type VerifyResetCodeRequest = z.infer<typeof verifyResetCodeRequestSchema>;

/** 驗證碼正確後設定新密碼；授權來自 verify 設定的 Cookie */
export const resetPasswordRequestSchema = z.object({ password: passwordSchema });
export type ResetPasswordRequest = z.infer<typeof resetPasswordRequestSchema>;

export const changePasswordRequestSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordSchema,
});
export type ChangePasswordRequest = z.infer<typeof changePasswordRequestSchema>;

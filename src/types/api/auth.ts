// /api/v1/auth 與帳號憑證的請求與回應（FR-AUTH、FR-ACC-01、02）。前後端共用。
// 登入憑證只放在 HttpOnly Cookie，回應本文不含 token（NFR-AUTH-04）。
import { z } from 'zod';

import { weightKgSchema } from './account.ts';

/** FR-AUTH-05：密碼至少 8 碼 */
export const passwordSchema = z.string().min(8).describe('至少 8 碼');

export const currentUserSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  emailVerified: z.boolean(),
});
export type CurrentUser = z.infer<typeof currentUserSchema>;

export const signupRequestSchema = z.object({
  email: z.email(),
  password: passwordSchema,
  nickname: z.string().trim().min(1),
  weightKg: weightKgSchema,
  timezone: z.string().min(1).describe('IANA 時區名稱，前端自動帶入（FR-AUTH-02）'),
});
export type SignupRequest = z.infer<typeof signupRequestSchema>;

export const loginRequestSchema = z.object({
  email: z.string().min(1),
  password: z.string().min(1),
});
export type LoginRequest = z.infer<typeof loginRequestSchema>;

export const forgotPasswordRequestSchema = z.object({ email: z.string().min(1) });
export type ForgotPasswordRequest = z.infer<typeof forgotPasswordRequestSchema>;

export const resetPasswordRequestSchema = z.object({
  tokenHash: z.string().min(1).describe('重設信連結中的 token_hash'),
  password: passwordSchema,
});
export type ResetPasswordRequest = z.infer<typeof resetPasswordRequestSchema>;

export const changePasswordRequestSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordSchema,
});
export type ChangePasswordRequest = z.infer<typeof changePasswordRequestSchema>;

export const changeEmailRequestSchema = z.object({
  password: z.string().min(1),
  newEmail: z.email(),
});
export type ChangeEmailRequest = z.infer<typeof changeEmailRequestSchema>;

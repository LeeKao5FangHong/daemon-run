// AuthService 的 /api/v1 實作。登入憑證在 HttpOnly Cookie，前端不處理 token（NFR-AUTH-04）。
import { profileSchema } from '@/types/api/account';
import { currentUserSchema } from '@/types/api/auth';

import { apiClient } from './apiClient';
import { ApiError } from './apiError';
import type { AuthService } from './auth';

export const httpAuthService: AuthService = {
  login(input) {
    return apiClient.post('/auth/login', { body: input, schema: currentUserSchema });
  },

  async logout() {
    await apiClient.post('/auth/logout');
  },

  async getCurrentUser() {
    try {
      return await apiClient.get('/auth/session', { schema: currentUserSchema });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'unauthorized') return null;
      throw error;
    }
  },

  // 回應 202；apiClient 不讀 202 的本文，驗證信寄到的就是送出的信箱
  async signup(input) {
    await apiClient.post('/auth/signup', { body: input });
  },

  async resendSignup(email, captchaToken) {
    await apiClient.post('/auth/signup/resend', { body: { email, captchaToken } });
  },

  verifyEmail(tokenHash) {
    return apiClient.post('/auth/email/verify', { body: { tokenHash }, schema: currentUserSchema });
  },

  createProfile(input) {
    return apiClient.post('/me/profile', { body: input, schema: profileSchema });
  },

  async forgotPassword(email, captchaToken) {
    await apiClient.post('/auth/password/forgot', { body: { email, captchaToken } });
  },

  async verifyResetCode(input) {
    await apiClient.post('/auth/password/verify', { body: input });
  },

  async resetPassword(input) {
    await apiClient.post('/auth/password/reset', { body: input });
  },
};

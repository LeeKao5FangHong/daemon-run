// AuthService 的 /api/v1 實作。登入憑證在 HttpOnly Cookie，前端不處理 token（NFR-AUTH-04）。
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
};

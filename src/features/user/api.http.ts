// UserApi 的 /api/v1 實作；只能讀寫自己的資料，由後端以登入 Cookie 判斷（NFR-COM-02）
import { apiClient } from '@/lib/apiClient';
import { profileSchema } from '@/types/api/account';

import type { UserApi } from './api';

export const httpUserApi: UserApi = {
  getProfile() {
    return apiClient.get('/me/profile', { schema: profileSchema });
  },

  updateProfile(input) {
    return apiClient.patch('/me/profile', { body: input, schema: profileSchema });
  },
  async clearTestGoals() {
    await apiClient.delete('/test/goals');
  },
  async applyTestGoals() {
    await apiClient.post('/test/goals/apply');
  },
};

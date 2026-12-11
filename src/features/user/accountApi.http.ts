// AccountApi 的 /api/v1 實作（supabase/functions/api/routes/account.ts）
import { apiClient } from '@/lib/apiClient';
import { cancelDeletionResponseSchema, requestDeletionResponseSchema } from '@/types/api/account';

import type { AccountApi } from './accountApi';

export const httpAccountApi: AccountApi = {
  async changePassword(input) {
    await apiClient.put('/me/password', { body: input });
  },

  requestDeletion(password) {
    return apiClient.post('/me/deletion', {
      body: { password },
      schema: requestDeletionResponseSchema,
    });
  },

  async cancelDeletion() {
    await apiClient.delete('/me/deletion', { schema: cancelDeletionResponseSchema });
  },
};

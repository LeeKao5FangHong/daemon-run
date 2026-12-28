// AccessKeysApi 的 /api/v1 實作（supabase/functions/api/routes/accessKeys.ts）
import { apiClient } from '@/lib/apiClient';
import {
  accessKeyListResponseSchema,
  accessKeyLogListResponseSchema,
  createAccessKeyResponseSchema,
} from '@/types/api/accessKeys';

import type { AccessKeysApi } from './accessKeysApi';

export const httpAccessKeysApi: AccessKeysApi = {
  async list() {
    const { items } = await apiClient.get('/me/access-keys', {
      schema: accessKeyListResponseSchema,
    });
    return items;
  },

  create(input) {
    return apiClient.post('/me/access-keys', {
      body: input,
      schema: createAccessKeyResponseSchema,
    });
  },

  async listLogs(id) {
    const { items } = await apiClient.get(`/me/access-keys/${id}/logs`, {
      schema: accessKeyLogListResponseSchema,
    });
    return items;
  },

  async revoke(id) {
    await apiClient.delete(`/me/access-keys/${id}`);
  },
};

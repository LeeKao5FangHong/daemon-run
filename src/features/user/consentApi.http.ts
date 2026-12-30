// ConsentApi 的 /api/v1 實作（supabase/functions/api/routes/consents.ts）
import { apiClient } from '@/lib/apiClient';
import { agreeResponseSchema } from '@/types/api/consents';

import type { ConsentApi } from './consentApi';

export const httpConsentApi: ConsentApi = {
  agree(consents) {
    return apiClient.post('/me/consents', { body: { consents }, schema: agreeResponseSchema });
  },
};

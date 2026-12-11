import { apiClient } from '@/lib/apiClient';
import { profileSchema } from '@/types/api/account';
import {
  personalRecordsResponseSchema,
  trendSummaryResponseSchema,
  weeklyKcalResponseSchema,
} from '@/types/api/trends';

import type { TrendsApi } from './api';

export const httpTrendsApi: TrendsApi = {
  getProfile: () => apiClient.get('/me/profile', { schema: profileSchema }),
  getSummary: (query) =>
    apiClient.get('/trends/summary', { query, schema: trendSummaryResponseSchema }),
  getWeeklyKcal: (query) =>
    apiClient.get('/trends/weekly-kcal', { query, schema: weeklyKcalResponseSchema }),
  getPersonalRecords: () =>
    apiClient.get('/trends/personal-records', { schema: personalRecordsResponseSchema }),
};

import { apiClient } from '@/lib/apiClient';
import { createdActivityResponseSchema } from '@/types/api/activities';

import type { RecordingApi } from './api';

export const httpRecordingApi: RecordingApi = {
  uploadGpsActivity(input) {
    return apiClient.post('/activities/gps', {
      body: input,
      schema: createdActivityResponseSchema,
    });
  },
};

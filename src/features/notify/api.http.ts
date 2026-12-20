import { apiClient } from '@/lib/apiClient';
import { notificationPrefsSchema } from '@/types/api/account';
import {
  notificationListResponseSchema,
  unsubscribeResponseSchema,
} from '@/types/api/notifications';

import type { NotifyApi } from './api';

export const httpNotifyApi: NotifyApi = {
  getNotifications: (params) =>
    apiClient.get('/notifications', { query: params, schema: notificationListResponseSchema }),
  markRead: (id) => apiClient.post(`/notifications/${id}/read`),
  markAllRead: () => apiClient.post('/notifications/read-all'),
  getPrefs: () => apiClient.get('/me/notification-prefs', { schema: notificationPrefsSchema }),
  savePrefs: (prefs) =>
    apiClient.put('/me/notification-prefs', { body: prefs, schema: notificationPrefsSchema }),
  unsubscribe: (token) =>
    apiClient.post('/notifications/unsubscribe', {
      body: { token },
      schema: unsubscribeResponseSchema,
    }),
};

import type { NotificationPrefs } from '@/types/api/account';
import type { NotificationListResponse, UnsubscribeResponse } from '@/types/api/notifications';

import { httpNotifyApi } from './api.http';

export type NotifyApi = {
  getNotifications(params: { cursor?: string; limit?: number }): Promise<NotificationListResponse>;
  markRead(id: string): Promise<void>;
  markAllRead(): Promise<void>;
  getPrefs(): Promise<NotificationPrefs>;
  savePrefs(prefs: NotificationPrefs): Promise<NotificationPrefs>;
  unsubscribe(token: string): Promise<UnsubscribeResponse>;
};

export const notifyApi: NotifyApi = httpNotifyApi;

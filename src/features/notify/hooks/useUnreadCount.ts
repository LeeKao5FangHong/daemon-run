import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { notifyApi } from '../api';
import { notifyKeys } from '../queryKeys';

// 進入頁面（key 含路徑）、切回分頁（Query 預設）與停留每 60 秒更新（NFR-NOTI-02）
export function useUnreadCount(pathname: string): number {
  const { data } = useQuery({
    queryKey: notifyKeys.unread(pathname),
    queryFn: () => notifyApi.getNotifications({ limit: 1 }),
    refetchInterval: 60_000,
    placeholderData: keepPreviousData,
  });
  return data?.unreadCount ?? 0;
}

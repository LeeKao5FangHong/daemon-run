import { useQuery } from '@tanstack/react-query';

import { activityKeys } from '@/features/history/queryKeys';

import { loadWeekActivities } from './api';

/**
 * 首頁用的本週紀錄（FR-HOME-02、05）。放在紀錄的查詢鍵底下，新增、編修、刪除紀錄後跟著重新讀取。
 * 還沒有個人資料（不知道時區）時不讀
 */
export function useHomeActivities(timeZone: string | undefined) {
  return useQuery({
    queryKey: [...activityKeys.all, 'home-week', timeZone],
    queryFn: () => loadWeekActivities(timeZone!, Date.now()),
    enabled: timeZone !== undefined,
  });
}

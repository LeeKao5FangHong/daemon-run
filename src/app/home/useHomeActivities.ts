import { useQuery } from '@tanstack/react-query';

import { activityKeys } from '@/features/history/queryKeys';

import { loadHasAnyActivity, loadWeekActivities } from './api';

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

/**
 * 使用者有沒有任何一筆紀錄。只有本週沒有紀錄時才需要問（enabled），
 * 本週有紀錄就一定有紀錄，不必再讀
 */
export function useHasAnyActivity(enabled: boolean) {
  return useQuery({
    queryKey: [...activityKeys.all, 'home-has-any'],
    queryFn: loadHasAnyActivity,
    enabled,
  });
}

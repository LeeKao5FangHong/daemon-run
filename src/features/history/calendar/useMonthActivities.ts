import { useQuery } from '@tanstack/react-query';

import { activityApi } from '../api';
import { activityKeys } from '../queryKeys';
import type { ActivityFilters, ActivitySummary } from '../types';

// 某個月的全部紀錄（不含隱藏與刪除）。列表一次最多 20 筆，所以要翻到最後一批
export function useMonthActivities(fromDay: number, toDay: number) {
  const filters: ActivityFilters = {
    keyword: '',
    types: [],
    tagIds: [],
    moods: [],
    includeHidden: false,
    minDistanceM: null,
    maxDistanceM: null,
    fromDay,
    toDay,
  };
  return useQuery({
    // 開頭和列表相同，紀錄有變動時一起失效
    queryKey: [...activityKeys.all, 'month', fromDay, toDay],
    queryFn: async () => {
      const items: ActivitySummary[] = [];
      let cursor: string | null = null;
      do {
        const page = await activityApi.getActivities({ ...filters, sort: 'default', cursor });
        items.push(...page.items);
        cursor = page.nextCursor;
      } while (cursor !== null);
      return items;
    },
  });
}

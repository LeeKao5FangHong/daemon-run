import { useInfiniteQuery } from '@tanstack/react-query';

import { tourAwareApi } from '../tourDemo';
import { activityKeys } from '../queryKeys';
import type { ActivityFilters, SortKey } from '../types';

export function useActivities(filters: ActivityFilters, sort: SortKey, deleted = false) {
  return useInfiniteQuery({
    queryKey: activityKeys.list(filters, sort, deleted),
    queryFn: ({ pageParam }) =>
      tourAwareApi.getActivities({ ...filters, sort, cursor: pageParam, deleted }),
    // 離開列表就丟掉已載入的批次，回來時從第一批重新載入
    gcTime: 0,
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
}

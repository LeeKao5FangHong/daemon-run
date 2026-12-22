import { useQuery } from '@tanstack/react-query';

import { ApiError } from '@/lib/apiError';

import { tourAwareApi } from '../tourDemo';
import { activityKeys } from '../queryKeys';

// 找不到（404）不重試；其他錯誤重試一次
export function useActivity(id: string) {
  return useQuery({
    queryKey: activityKeys.detail(id),
    queryFn: () => tourAwareApi.getActivity(id),
    retry: (failureCount, error) =>
      !(error instanceof ApiError && error.status === 404) && failureCount < 1,
  });
}

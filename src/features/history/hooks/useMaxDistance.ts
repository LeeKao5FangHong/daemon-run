import { useQuery } from '@tanstack/react-query';

import { activityApi } from '../api';
import { activityKeys } from '../queryKeys';

export function useMaxDistance() {
  return useQuery({
    queryKey: activityKeys.maxDistance,
    queryFn: () => activityApi.getMaxDistanceM(),
  });
}

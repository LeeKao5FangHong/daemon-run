import { useQuery } from '@tanstack/react-query';

import { activityApi } from '../api';
import { activityKeys } from '../queryKeys';

export function useTags() {
  return useQuery({ queryKey: activityKeys.tags, queryFn: () => activityApi.getTags() });
}

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { activityApi } from '../api';
import { activityKeys, trendKeys } from '../queryKeys';
import type { NewActivity } from '../types';

export function useCreateActivity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: NewActivity) => activityApi.createActivity(input),
    // 列表、最長距離與標籤都可能改變
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: activityKeys.all }),
        queryClient.invalidateQueries({ queryKey: activityKeys.tags }),
        queryClient.invalidateQueries({ queryKey: trendKeys.all }),
      ]),
  });
}

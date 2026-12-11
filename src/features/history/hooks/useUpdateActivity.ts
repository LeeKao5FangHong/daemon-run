import { useMutation, useQueryClient } from '@tanstack/react-query';

import { activityApi } from '../api';
import { activityKeys, trendKeys } from '../queryKeys';
import type { NewActivity } from '../types';

export function useUpdateActivity(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ input, version }: { input: NewActivity; version: number }) =>
      activityApi.updateActivity(id, input, version),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: activityKeys.all }),
        queryClient.invalidateQueries({ queryKey: activityKeys.tags }),
        queryClient.invalidateQueries({ queryKey: trendKeys.all }),
      ]),
  });
}

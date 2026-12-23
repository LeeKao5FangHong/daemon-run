import { useMutation, useQueryClient } from '@tanstack/react-query';

import { activityApi } from '../api';
import { activityKeys } from '../queryKeys';

export function useCreateTag() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (name: string) => activityApi.createTag(name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: activityKeys.tags }),
  });
}

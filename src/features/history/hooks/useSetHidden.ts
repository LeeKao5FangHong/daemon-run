import { useMutation, useQueryClient } from '@tanstack/react-query';

import { tourAwareApi } from '../tourDemo';
import { activityKeys, trendKeys } from '../queryKeys';

export function useSetHidden(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ isHidden, version }: { isHidden: boolean; version: number }) =>
      tourAwareApi.setHidden(id, isHidden, version),
    // 衝突時也重新查詢，畫面才會是最新版本
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: activityKeys.all }),
        queryClient.invalidateQueries({ queryKey: trendKeys.all }),
      ]),
  });
}

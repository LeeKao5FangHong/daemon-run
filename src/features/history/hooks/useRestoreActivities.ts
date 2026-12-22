import { useMutation, useQueryClient } from '@tanstack/react-query';

import { tourAwareApi } from '../tourDemo';
import { activityKeys, trendKeys } from '../queryKeys';

export function useRestoreActivities() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (ids: string[]) => tourAwareApi.restoreActivities(ids),
    // 失敗（例如期滿）也重新查詢，清單才不會留著不能還原的項目
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: activityKeys.all }),
        queryClient.invalidateQueries({ queryKey: trendKeys.all }),
      ]),
  });
}

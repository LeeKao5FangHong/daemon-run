import { useMutation, useQueryClient } from '@tanstack/react-query';

import { tourAwareApi } from '../tourDemo';
import { activityKeys, trendKeys } from '../queryKeys';

export function useDeleteActivities() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (ids: string[]) => tourAwareApi.deleteActivities(ids),
    // 等列表重新查詢完才算完成，畫面不會先閃回舊資料
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: activityKeys.all }),
        queryClient.invalidateQueries({ queryKey: trendKeys.all }),
      ]),
  });
}

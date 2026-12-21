import { useMutation, useQueryClient } from '@tanstack/react-query';

import { activityApi } from '../api';
import { activityKeys, trendKeys } from '../queryKeys';
import type { CreatedActivity, NewActivity } from '../types';

export function useCreateActivity(
  // GPS 紀錄改用上傳軌跡的方式建立
  create: (input: NewActivity) => Promise<CreatedActivity> = (input) =>
    activityApi.createActivity(input),
) {
  const queryClient = useQueryClient();

  // 成功時的資料是 CreatedActivity，結果畫面用它顯示熱量、破紀錄與徽章（FR-REC-06）
  return useMutation({
    mutationFn: create,
    // 列表、最長距離與標籤都可能改變
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: activityKeys.all }),
        queryClient.invalidateQueries({ queryKey: activityKeys.tags }),
        queryClient.invalidateQueries({ queryKey: trendKeys.all }),
      ]),
  });
}

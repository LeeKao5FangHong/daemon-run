import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { shopApi } from '../api';
import { characterKeys } from '../queryKeys';

// 待付款時每 1 秒重查，最多 30 次（約 30 秒）後停止，保留「處理中」（216-ecpay-gem-purchase design.md）
const POLL_MS = 1000;
const MAX_POLLS = 30;

// 回到商店後的訂單狀態（FR-SHOP-08、NFR-SHOP-05）；入帳後重新取得餘額。
// shouldPoll：只有經綠界正常返回（result=done）時才等通知，按上一頁回來的查一次就好
export function useGemOrder(orderId: string | undefined, { shouldPoll = true } = {}) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: characterKeys.gemOrder(orderId ?? ''),
    queryFn: () => shopApi.getGemOrder(orderId ?? ''),
    enabled: orderId !== undefined,
    refetchInterval: ({ state }) =>
      shouldPoll && state.data?.status === 'pending' && state.dataUpdateCount < MAX_POLLS
        ? POLL_MS
        : false,
  });

  const status = query.data?.status;
  useEffect(() => {
    if (status === 'paid') void queryClient.invalidateQueries({ queryKey: characterKeys.wallet });
  }, [status, queryClient]);

  // 結果物件沒有更新次數，從快取的狀態讀；每次更新都會重新渲染，所以值是新的
  const updates = queryClient.getQueryState(characterKeys.gemOrder(orderId ?? ''))?.dataUpdateCount;
  return {
    ...query,
    isPollingStopped: shouldPoll && status === 'pending' && (updates ?? 0) >= MAX_POLLS,
  };
}

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { shopApi } from '../api';
import { characterKeys } from '../queryKeys';
import type { ExchangeGemsInput } from '../types';

// 鹹酥雞換荷包蛋（暫定）
export function useExchangeGems() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ExchangeGemsInput) => shopApi.exchangeGems(input),
    onSuccess: ({ wallet }) => queryClient.setQueryData(characterKeys.wallet, wallet),
  });
}

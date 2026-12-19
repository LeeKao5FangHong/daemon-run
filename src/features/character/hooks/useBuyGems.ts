import { useMutation, useQueryClient } from '@tanstack/react-query';

import { shopApi } from '../api';
import { characterKeys } from '../queryKeys';
import type { BuyGemsInput } from '../types';

// 購買儲值幣（FR-SHOP-08）。金流服務未定，目前是假付款：直接入帳
export function useBuyGems() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: BuyGemsInput) => shopApi.buyGems(input),
    onSuccess: ({ wallet }) => queryClient.setQueryData(characterKeys.wallet, wallet),
  });
}

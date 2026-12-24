import { useMutation, useQueryClient } from '@tanstack/react-query';

import { shopApi } from '../api';
import { markOutfitNew } from '../newOutfitStore';
import { characterKeys } from '../queryKeys';
import type { PurchaseItemInput } from '../types';

// 購買一件配件或一種特殊顏色（FR-SHOP-04、FR-COIN-10）。requestId 由呼叫端在開啟確認視窗時產生，
// 重送同一個請求不會重複扣款（NFR-SHOP-02）
export function usePurchaseItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: PurchaseItemInput) => shopApi.purchaseItem(input),
    onSuccess: ({ wallet }, { itemKind, itemId }) => {
      markOutfitNew(itemId);
      queryClient.setQueryData(characterKeys.wallet, wallet);
      return queryClient.invalidateQueries({
        queryKey: itemKind === 'color' ? characterKeys.colors : characterKeys.accessories,
      });
    },
  });
}

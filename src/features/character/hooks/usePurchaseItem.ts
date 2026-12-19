import { useMutation, useQueryClient } from '@tanstack/react-query';

import { shopApi } from '../api';
import { markOutfitNew } from '../newOutfitStore';
import { characterKeys } from '../queryKeys';

// 購買單件物品（FR-SHOP-04）。requestId 由呼叫端在開啟確認視窗時產生，重送同一個請求不會重複扣款
export function usePurchaseItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { accessoryId: string; requestId: string }) => shopApi.purchaseItem(input),
    onSuccess: ({ wallet }, { accessoryId }) => {
      markOutfitNew(accessoryId);
      queryClient.setQueryData(characterKeys.wallet, wallet);
      return queryClient.invalidateQueries({ queryKey: characterKeys.accessories });
    },
  });
}

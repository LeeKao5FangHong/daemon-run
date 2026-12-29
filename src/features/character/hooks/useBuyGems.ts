import { useMutation } from '@tanstack/react-query';

import { shopApi } from '../api';
import { submitPaymentForm } from '../paymentForm';
import { rememberPendingGemOrder } from '../pendingGemOrder';
import type { BuyGemsInput } from '../types';

// 購買鹹酥雞（FR-SHOP-07）：建立訂單後以表單導向綠界付款頁。入帳由綠界的付款結果通知決定，
// 回到商店後用 useGemOrder 看結果
export function useBuyGems() {
  return useMutation({
    mutationFn: (input: BuyGemsInput) => shopApi.buyGems(input),
    onSuccess: ({ orderId, action, fields }) => {
      rememberPendingGemOrder(orderId);
      submitPaymentForm(action, fields);
    },
  });
}

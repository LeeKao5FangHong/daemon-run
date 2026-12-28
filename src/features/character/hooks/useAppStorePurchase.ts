import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ApiError } from '@/lib/apiError';
import type { AppStoreProductId } from '@/types/api/character';

import { shopApi } from '../api';
import {
  addPendingReceipt,
  currentAppStore,
  readPendingReceipts,
  removePendingReceipt,
  type AppStoreBilling,
} from '../appStore';
import { characterKeys } from '../queryKeys';
import type { AppStorePurchaseResult, AppStoreReceipt } from '../types';

// 付款完成、但送後端入帳失敗（斷線等）：憑證留在手機，下次打開商店自動補入帳
export class AppStoreCreditPendingError extends Error {
  constructor() {
    super('credit_pending');
    this.name = 'AppStoreCreditPendingError';
  }
}

// 後端明確拒絕的憑證再送也不會成功，從手機刪掉（真的商店沒有確認交付的購買會自動退款）
const REJECTED_CODES: ReadonlySet<string> = new Set([
  'conflict',
  'purchase_invalid',
  'not_found',
  'invalid_request',
]);

function isRejected(receipt: AppStoreReceipt, error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  // 測試商店在正式環境永遠不能用；真的商店的 store_unavailable 是後端還沒串接，憑證留著等之後補入帳
  if (error.code === 'store_unavailable') return receipt.store === 'test';
  return REJECTED_CODES.has(error.code);
}

async function redeem(
  billing: AppStoreBilling,
  receipt: AppStoreReceipt,
): Promise<AppStorePurchaseResult> {
  try {
    const result = await shopApi.redeemAppStorePurchase(receipt);
    removePendingReceipt(receipt.purchaseToken);
    await billing.finish(receipt);
    return result;
  } catch (error) {
    if (isRejected(receipt, error)) removePendingReceipt(receipt.purchaseToken);
    throw error;
  }
}

// App 內購買鹹酥雞（#241 PoC）：App 商店付款 → 憑證先存手機 → 後端入帳。使用者取消付款時結果是 null
export function useAppStorePurchase(billing: AppStoreBilling = currentAppStore()) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (productId: AppStoreProductId) => {
      const receipt = await billing.purchase(productId);
      if (!receipt) return null;
      addPendingReceipt(receipt);
      try {
        return await redeem(billing, receipt);
      } catch (error) {
        throw isRejected(receipt, error) ? error : new AppStoreCreditPendingError();
      }
    },
    onSuccess: (result) => {
      if (result) queryClient.setQueryData(characterKeys.wallet, result.wallet);
    },
  });
}

// 打開商店時把手機上還沒入帳的憑證再送一次；結果是這次補入帳的鹹酥雞個數
export function useRedeemPendingReceipts(billing: AppStoreBilling = currentAppStore()) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      let credited = 0;
      for (const receipt of readPendingReceipts()) {
        try {
          const result = await redeem(billing, receipt);
          queryClient.setQueryData(characterKeys.wallet, result.wallet);
          if (result.isCredited) credited += result.gems;
        } catch {
          // 還是送不出去：留著下次再試
        }
      }
      return credited;
    },
  });
}

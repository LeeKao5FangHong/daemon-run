// App 內購買鹹酥雞（#241 PoC）：App 在 App 商店付款後送來購買憑證，這裡驗證憑證、依商品代碼決定個數並入帳。
// App 版不能用綠界（商店規定虛擬貨幣要走 App 內購買），所以和網頁的綠界訂單分開。
// 目前只有測試商店：沒有真的付款，只在開了測試工具的環境（ENABLE_TEST_ENDPOINTS=true）可用；
// Google Play、App Store 要等開發者帳號與商品建好，再用它們的伺服器 API 驗證憑證（見 docs/conventions/app-development.md）。
import type { SupabaseClient } from '@supabase/supabase-js';

import {
  APP_STORE_PRODUCTS,
  type AppStorePurchaseRequest,
  type AppStorePurchaseResponse,
} from '../../../../src/types/api/character.ts';
import { EndpointError } from '../../_shared/errors.ts';

// 測試商店的購買憑證：App 端產生的 test_ 加 UUID
const TEST_TOKEN = /^test_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

type CreditResult =
  | { coinBalance: number; gemBalance: number; gems: number; isCredited: boolean }
  | { error: 'conflict' };

/** 商品代碼對應的鹹酥雞個數；不認得的代碼是 undefined */
export function gemsOfProduct(productId: string): number | undefined {
  return Object.hasOwn(APP_STORE_PRODUCTS, productId)
    ? APP_STORE_PRODUCTS[productId as keyof typeof APP_STORE_PRODUCTS]
    : undefined;
}

/** 確認憑證是這個商店真的完成的購買；不能用的商店丟 store_unavailable，憑證不對丟 purchase_invalid */
export function verifyAppStorePurchase(
  request: AppStorePurchaseRequest,
  options: { isTestStoreEnabled: boolean },
): void {
  if (request.store === 'test') {
    if (!options.isTestStoreEnabled) throw new EndpointError('store_unavailable');
    if (!TEST_TOKEN.test(request.purchaseToken)) throw new EndpointError('purchase_invalid');
    return;
  }
  // google_play：Google Play Developer API purchases.products.get；app_store：App Store Server API。都還沒串接
  throw new EndpointError('store_unavailable');
}

export async function redeemAppStorePurchase(
  admin: SupabaseClient,
  userId: string,
  request: AppStorePurchaseRequest,
  options: { isTestStoreEnabled: boolean },
): Promise<AppStorePurchaseResponse> {
  const gems = gemsOfProduct(request.productId);
  if (gems === undefined) throw new EndpointError('not_found');
  verifyAppStorePurchase(request, options);

  const { data, error } = await admin.rpc('credit_app_store_purchase', {
    p_user_id: userId,
    p_store: request.store,
    p_product_id: request.productId,
    p_purchase_token: request.purchaseToken,
    p_gems: gems,
  });
  if (error) throw error;
  const result = data as CreditResult;
  if ('error' in result) throw new EndpointError(result.error);
  return {
    wallet: { coinBalance: result.coinBalance, gemBalance: result.gemBalance },
    gems: result.gems,
    isCredited: result.isCredited,
  };
}

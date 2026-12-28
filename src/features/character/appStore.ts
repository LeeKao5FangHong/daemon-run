// App 內購買鹹酥雞（#241 PoC，規格待 #238 補）：App 商店規定虛擬貨幣要用 App 內購買，App 版不能導向綠界。
// 流程：在 App 商店付款 → 拿到購買憑證 → 先記在手機 → 送後端驗證並入帳 → 通知商店已交付 → 刪掉手機的紀錄。
// 送後端失敗（斷線、App 被關掉）時憑證還在手機，下次打開商店再送一次；後端以憑證去重，不會重複入帳。
//
// App 商店的介面寫成 AppStoreBilling：之後串 Google Play Billing、StoreKit 只換實作，畫面與後端的流程不變。
// 目前只有測試商店：沿用之前「付款服務尚未開通，鹹酥雞直接入帳」的測試流程，確認後直接產生憑證，不會付款。
import { zhTW } from '@/locales/zh-TW';
import { APP_STORE_PRODUCTS, type AppStore, type AppStoreProductId } from '@/types/api/character';

import type { AppStoreReceipt } from './types';

export type AppStoreProduct = {
  productId: AppStoreProductId;
  gems: number;
  // 顯示的價格；真的商店由商店依使用者的國家與幣別提供
  priceLabel: string;
};

export type AppStoreBilling = {
  store: AppStore;
  // 商店上架的鹹酥雞商品，由少到多
  getProducts(): Promise<AppStoreProduct[]>;
  // 開啟商店的付款畫面，付款完成回傳購買憑證；使用者取消回傳 null
  purchase(productId: AppStoreProductId): Promise<AppStoreReceipt | null>;
  // 後端入帳後通知商店「已交付」（Google Play 的 consume：3 天內沒有確認會自動退款）
  finish(receipt: AppStoreReceipt): Promise<void>;
};

// 測試商店：沒有商店的付款畫面，畫面上的確認視窗就是付款；憑證是 test_ 加 UUID，後端只在開了測試工具的環境接受
export const testStoreBilling: AppStoreBilling = {
  store: 'test',
  getProducts: () =>
    Promise.resolve(
      Object.entries(APP_STORE_PRODUCTS).map(([productId, gems]) => ({
        productId: productId as AppStoreProductId,
        gems,
        // 1 元 = 1 個（shop.md FR-SHOP-07）
        priceLabel: zhTW.shop.gem.priceTwd(gems),
      })),
    ),
  purchase: (productId) =>
    Promise.resolve({ store: 'test', productId, purchaseToken: `test_${crypto.randomUUID()}` }),
  finish: () => Promise.resolve(),
};

// 目前使用的 App 商店。Google Play Billing、StoreKit 串好後依平台回傳對應的實作
export function currentAppStore(): AppStoreBilling {
  return testStoreBilling;
}

// ---------- 還沒入帳的購買憑證（存在手機） ----------

const PENDING_KEY = 'daemon-run:app-store-pending';

function isReceipt(value: unknown): value is AppStoreReceipt {
  if (typeof value !== 'object' || value === null) return false;
  const receipt = value as Record<string, unknown>;
  return (
    typeof receipt.store === 'string' &&
    typeof receipt.productId === 'string' &&
    typeof receipt.purchaseToken === 'string'
  );
}

export function readPendingReceipts(): AppStoreReceipt[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(PENDING_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isReceipt) : [];
  } catch {
    return [];
  }
}

function writePendingReceipts(receipts: AppStoreReceipt[]) {
  if (receipts.length === 0) localStorage.removeItem(PENDING_KEY);
  else localStorage.setItem(PENDING_KEY, JSON.stringify(receipts));
}

export function addPendingReceipt(receipt: AppStoreReceipt) {
  const others = readPendingReceipts().filter(
    (item) => item.purchaseToken !== receipt.purchaseToken,
  );
  writePendingReceipts([...others, receipt]);
}

export function removePendingReceipt(purchaseToken: string) {
  writePendingReceipts(
    readPendingReceipts().filter((item) => item.purchaseToken !== purchaseToken),
  );
}

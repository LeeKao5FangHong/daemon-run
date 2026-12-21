import { sampleCharacterApi, sampleShopApi } from './api.sample';
import type {
  AccessoryEntry,
  BuyGemsInput,
  BuyGemsResult,
  ExchangeGemsInput,
  ExchangeGemsResult,
  CharacterLook,
  ColorEntry,
  PurchaseItemInput,
  PurchaseItemResult,
  SaveLookInput,
  Wallet,
} from './types';

export type CharacterApi = {
  // 目前造型（FR-CHAR-09）
  getLook(): Promise<CharacterLook>;
  // 儲存造型；有未擁有的顏色或配件、或類別不符時 403（FR-CHAR-14，後端驗證）
  saveLook(input: SaveLookInput): Promise<CharacterLook>;
  // 所有顏色與配件（含未擁有的）與本人的擁有狀態、解鎖進度
  getColors(): Promise<ColorEntry[]>;
  getAccessories(): Promise<AccessoryEntry[]>;
};

export type ShopApi = {
  getWallet(): Promise<Wallet>;
  // 購買單件；餘額不足、已擁有、解鎖型物品都回錯誤（價格與餘額由後端判定）
  purchaseItem(input: PurchaseItemInput): Promise<PurchaseItemResult>;
  // 購買儲值幣：金流服務未定，目前是假付款（直接入帳）
  buyGems(input: BuyGemsInput): Promise<BuyGemsResult>;
  // 鹹酥雞換荷包蛋；鹹酥雞不足時回錯誤
  exchangeGems(input: ExchangeGemsInput): Promise<ExchangeGemsResult>;
  // 每週達標獎勵：同一週（週起始日）只發一次
  claimWeeklyReward(weekStart: string): Promise<{ wallet: Wallet; isGranted: boolean }>;
  // 每日達標獎勵：同一天（YYYY-MM-DD，台灣時間）只發一次
  claimDailyReward(day: string): Promise<{ wallet: Wallet; isGranted: boolean }>;
};

// 後端（#142）完成後改為 api.http.ts（用 lib/apiClient.ts）；範例版留給測試與開發
export const characterApi: CharacterApi = sampleCharacterApi;
export const shopApi: ShopApi = sampleShopApi;

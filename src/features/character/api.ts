import { httpCharacterApi, httpShopApi } from './api.http';
import type {
  AccessoryEntry,
  AppStorePurchaseResult,
  AppStoreReceipt,
  BuyGemsInput,
  TestOutfit,
  BuyGemsResult,
  CoinGrant,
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
  // 所有顏色與配件（含未擁有的）與本人的擁有狀態
  getColors(): Promise<ColorEntry[]>;
  getAccessories(): Promise<AccessoryEntry[]>;
};

export type ShopApi = {
  getWallet(): Promise<Wallet>;
  // 某一天（YYYY-MM-DD，台灣時間）本人得到的荷包蛋：運動獎勵、目標獎勵，以後端的發放紀錄為準。
  // 每週目標獎勵列在那一週的週一
  getCoinGrants(day: string): Promise<CoinGrant[]>;
  // 購買一件配件或一種特殊顏色；餘額不足、已擁有、不販售都回錯誤（價格與餘額由後端判定）
  purchaseItem(input: PurchaseItemInput): Promise<PurchaseItemResult>;
  // 購買儲值幣：金流服務未定，目前是假付款（直接入帳）
  buyGems(input: BuyGemsInput): Promise<BuyGemsResult>;
  // App 內購買鹹酥雞（#241 PoC）：送出 App 商店的購買憑證，後端驗證後入帳；同一個憑證重送不重複入帳
  redeemAppStorePurchase(receipt: AppStoreReceipt): Promise<AppStorePurchaseResult>;
  // 鹹酥雞換荷包蛋；鹹酥雞不足時回錯誤
  exchangeGems(input: ExchangeGemsInput): Promise<ExchangeGemsResult>;
  // 每日達標獎勵：同一天（YYYY-MM-DD，台灣時間）只發一次
  claimDailyReward(day: string): Promise<{ wallet: Wallet; isGranted: boolean }>;
  // 測試用（首頁「測試」鈕）：只有開了測試工具的環境（開發、驗證）有這幾支 API，正式環境會失敗
  // 隨機送一件還沒擁有的配件或特殊顏色；都已擁有時是 null
  grantTestOutfit(): Promise<TestOutfit | null>;
  // 清除所有已擁有的配件與特殊顏色，造型回到預設
  clearTestOutfits(): Promise<void>;
  // 清掉今天的荷包蛋獎勵領取紀錄，之後新增紀錄可以再領一次每日獎勵
  resetTodayCoinGrants(): Promise<void>;
};

// 接 /api/v1；範例實作 api.sample.ts 只給測試用（src/test/setup.ts 預設替換成它）。
// 用複本，測試替換方法時 httpCharacterApi、httpShopApi 不受影響
export const characterApi: CharacterApi = { ...httpCharacterApi };
export const shopApi: ShopApi = { ...httpShopApi };

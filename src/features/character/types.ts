// 資料模型照 docs/specs/07-character/README.md 與 coins.md。時間一律是 epoch 毫秒
import type { UnlockMetric as ApiUnlockMetric } from '@/types/api/character';

export type AccessoryCategory = 'face' | 'hat' | 'accessory' | 'sock' | 'special';

// 目標款免費獲得的條件（coins.md「條件的定義」）：metric 對應 zh-TW 的條件文字，threshold 是門檻
export type UnlockMetric = ApiUnlockMetric;

export type UnlockRule = { metric: UnlockMetric; threshold: number };

// 造型（CharacterLook）：一人一筆；null 是「不佩戴」
export type CharacterLook = {
  colorId: string;
  faceId: string | null;
  hatId: string | null;
  accessoryId: string | null;
  sockId: string | null;
  specialId: string | null;
  updatedAt: number;
};

// 儲存造型的內容（不含 updatedAt）
export type SaveLookInput = Pick<
  CharacterLook,
  'colorId' | 'faceId' | 'hatId' | 'accessoryId' | 'sockId' | 'specialId'
>;

// 基本款只能購買；目標款可以達成條件免費獲得，也能用荷包蛋購買（FR-COIN-10）；
// 活動款只在活動期間內購買或免費獲得，拿到後永久保留（coins.md「活動款」）
export type AcquireMode = 'basic' | 'goal' | 'event';
export type Currency = 'coin' | 'gem';

// 顏色（CharacterColor），加上本人的擁有狀態（UserColor）。彩虹的 hex 是 RAINBOW_COLOR。
export type ColorEntry = {
  id: string;
  name: string;
  hex: string;
  acquire: 'default' | 'goal';
  // 荷包蛋價格；預設色不販售
  price: number | null;
  unlockRule: UnlockRule | null;
  // 目標款條件的目前數值（顯示「12 / 15」）；沒有條件或讀不到時為 null
  progress: number | null;
  sortOrder: number;
  isOwned: boolean;
};

// 配件（Accessory），加上本人的擁有狀態（UserAccessory）。所有道具只用荷包蛋標價（FR-COIN-10）
export type AccessoryEntry = {
  id: string;
  name: string;
  category: AccessoryCategory;
  acquire: AcquireMode;
  price: number;
  // 活動款的活動期間（YYYY-MM-DD，兩天都含）；其他類型是 null
  eventStart: string | null;
  eventEnd: string | null;
  // 活動款目前在活動期間內：商店顯示「期間限定」；其他類型是 false
  isEventActive: boolean;
  // 目標款與活動款的免費獲得條件；基本款是 null
  unlockRule: UnlockRule | null;
  // 目標款條件的目前數值（顯示「12 / 15」）；沒有條件或讀不到時為 null
  progress: number | null;
  sortOrder: number;
  isOwned: boolean;
};

export type Wallet = { coinBalance: number; gemBalance: number };

// 一筆荷包蛋發放（CoinGrant）：運動獎勵、目標獎勵或每週目標獎勵（FR-COIN-01、02、28）
export type CoinGrant = { type: 'activity' | 'daily_goal' | 'weekly_goal'; amount: number };

export type GemPack = 30 | 50 | 100 | 150 | 300;

// 鹹酥雞方案（FR-SHOP-07）：1 元 = 1 個。實際金額由後端依方案決定，這裡只用來顯示
export const GEM_PACKS: readonly { gems: GemPack; amountTwd: number }[] = (
  [30, 50, 100, 150, 300] as const
).map((gems) => ({ gems, amountTwd: gems }));

export type GemOrderStatus = 'pending' | 'paid' | 'failed' | 'canceled' | 'refunded';

export type GemOrder = {
  id: string;
  gems: GemPack;
  amountTwd: number;
  status: GemOrderStatus;
  createdAt: number;
  paidAt: number | null;
};

export type ItemKind = 'accessory' | 'color';

export type PurchaseItemInput = {
  itemKind: ItemKind;
  itemId: string;
  // 同一個請求重送只處理一次（NFR-SHOP-02）
  requestId: string;
};

export type PurchaseItemResult = { wallet: Wallet; itemKind: ItemKind; itemId: string };

// 測試用：送出的物品
export type TestOutfit = { kind: 'accessory' | 'color'; id: string; name: string };

export type BuyGemsInput = { gems: GemPack };
// 新訂單與導向綠界付款頁的表單：前端以表單 POST 把 fields 送到 action
export type BuyGemsResult = { orderId: string; action: string; fields: Record<string, string> };

export type ExchangeGemsInput = { gems: number; requestId: string };
export type ExchangeGemsResult = { wallet: Wallet };

// 一個鹹酥雞換幾個荷包蛋（暫定）
export const EGGS_PER_GEM = 1;

export { DAILY_REWARD_COINS } from '@/lib/dailyReward';

// 資料模型照 docs/specs/07-character/README.md（PR #149）。時間一律是 epoch 毫秒

export type AccessoryCategory = 'face' | 'hat' | 'accessory';

// 解鎖條件：metric 對應 zh-TW 的條件文字，threshold 是門檻
export type UnlockMetric =
  | 'winter_activity_count'
  | 'summer_activity_count'
  | 'night_activity_count'
  | 'activity_count'
  | 'walk_count'
  | 'goal_met_count'
  | 'goal_streak_days'
  | 'badge_count'
  | 'achievement'
  // 條件待定（運動眼鏡、愛心眼鏡、特殊顏色）
  | 'tbd';

export type UnlockRule = { metric: UnlockMetric; threshold: number };

// 造型（CharacterLook）：一人一筆；null 是「不佩戴」
export type CharacterLook = {
  colorId: string;
  faceId: string | null;
  hatId: string | null;
  accessoryId: string | null;
  updatedAt: number;
};

// 儲存造型的內容（不含 updatedAt）
export type SaveLookInput = Pick<CharacterLook, 'colorId' | 'faceId' | 'hatId' | 'accessoryId'>;

export type AcquireMode = 'purchase' | 'unlock';
export type Currency = 'coin' | 'gem';

// 解鎖進度；沒有進度資料的條件（待定）是 null
export type UnlockProgress = { current: number; target: number };

// 顏色（CharacterColor），加上本人的擁有狀態（UserColor）
export type ColorEntry = {
  id: string;
  name: string;
  hex: string;
  acquire: 'default' | 'unlock';
  unlockRule: UnlockRule | null;
  sortOrder: number;
  isOwned: boolean;
  progress: UnlockProgress | null;
};

// 配件（Accessory），加上本人的擁有狀態（UserAccessory）。
// art 是正面站姿的穿戴圖與單品圖；artByPose 之後改成後端網址時只換來源（暫定，見 design.md）
export type AccessoryEntry = {
  id: string;
  name: string;
  category: AccessoryCategory;
  acquire: AcquireMode;
  priceCurrency: Currency | null;
  price: number | null;
  unlockRule: UnlockRule | null;
  sortOrder: number;
  isOwned: boolean;
  progress: UnlockProgress | null;
};

export type Wallet = { coinBalance: number; gemBalance: number };

export type GemPack = 3 | 5 | 15 | 30;

// 儲值幣方案與價格（新台幣，暫定）
export const GEM_PACKS: readonly { gems: GemPack; amountTwd: number }[] = [
  { gems: 3, amountTwd: 30 },
  { gems: 5, amountTwd: 50 },
  { gems: 15, amountTwd: 150 },
  { gems: 30, amountTwd: 300 },
];

export type PurchaseItemInput = {
  accessoryId: string;
  // 同一個請求重送只處理一次（NFR-SHOP-02）
  requestId: string;
};

export type PurchaseItemResult = { wallet: Wallet; accessoryId: string };

export type BuyGemsInput = { gems: GemPack; requestId: string };
export type BuyGemsResult = { wallet: Wallet };

export type ExchangeGemsInput = { gems: number; requestId: string };
export type ExchangeGemsResult = { wallet: Wallet };

// 一個鹹酥雞換幾個荷包蛋（暫定）
export const EGGS_PER_GEM = 1;

// 每週達標獎勵的荷包蛋數量（暫定）
export const WEEKLY_REWARD_COINS = 100;
export { DAILY_REWARD_COINS } from '@/lib/dailyReward';

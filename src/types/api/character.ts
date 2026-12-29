// /api/v1/character、/wallet、/shop 的請求與回應（07-character：FR-CHAR-04..09、14，FR-SHOP-01..06、09、10，
// FR-COIN-01..05、10）。前後端共用；被 Edge Function 匯入，不能使用 Vite 專屬語法或瀏覽器 API。
import { z } from 'zod';

import { epochMsSchema, localDateSchema, uuidSchema } from './common.ts';

/** 物品 id：與前端圖檔的鍵相同（cap、beanie、default、rainbow…） */
const itemIdSchema = z
  .string()
  .regex(/^[a-z][a-z0-9-]*$/)
  .max(40);

export const accessoryCategorySchema = z.enum(['face', 'hat', 'accessory', 'sock', 'special']);
export type AccessoryCategory = z.infer<typeof accessoryCategorySchema>;

/** 目標款的免費獲得條件（coins.md「目標款條件的定義」）；第一階段只顯示條件，不判斷進度 */
export const unlockMetricSchema = z.enum([
  'activity_count',
  'walk_count',
  'run_count',
  'winter_activity_count',
  'summer_activity_count',
  'night_activity_count',
  'goal_met_count',
  'goal_streak_days',
  'badge_count',
  'week_streak',
  'coin_earned_total',
  'event_activity_count',
  'event_goal_met_count',
]);
export type UnlockMetric = z.infer<typeof unlockMetricSchema>;

export const unlockRuleSchema = z.object({
  metric: unlockMetricSchema,
  threshold: z.number().int().positive(),
});
export type UnlockRule = z.infer<typeof unlockRuleSchema>;

// ---------- 造型 ----------

const lookFieldsSchema = z.object({
  colorId: itemIdSchema,
  faceId: itemIdSchema.nullable().describe('面飾類；null 是不佩戴'),
  hatId: itemIdSchema.nullable().describe('帽子類；null 是不佩戴'),
  accessoryId: itemIdSchema.nullable().describe('配件類；null 是不佩戴'),
  // 舊版後端還沒有這個欄位時當成不佩戴，前端先上線也不會讀取失敗
  sockId: itemIdSchema.nullable().default(null).describe('襪子類；null 是不佩戴'),
  specialId: itemIdSchema.nullable().default(null).describe('特殊類；null 是不佩戴'),
});

export const saveLookRequestSchema = lookFieldsSchema;
export type SaveLookRequest = z.infer<typeof saveLookRequestSchema>;

export const characterLookSchema = lookFieldsSchema.extend({
  updatedAt: epochMsSchema.nullable().describe('沒有儲存過（預設造型）時為 null'),
});
export type CharacterLookResponse = z.infer<typeof characterLookSchema>;

// ---------- 目錄 ----------

export const colorEntrySchema = z.object({
  id: itemIdSchema,
  name: z.string(),
  hex: z.string().nullable().describe('#RRGGBB；彩虹等漸層色由前端依 id 繪製，為 null'),
  acquire: z.enum(['default', 'goal']).describe('default：每個人都有；goal：目標款'),
  price: z.number().int().nullable().describe('荷包蛋價格；預設色不販售，為 null'),
  unlockRule: unlockRuleSchema.nullable(),
  progress: z
    .number()
    .int()
    .nullable()
    .describe(
      '目標款條件的目前數值（FR-COIN-16 的計算方式），例如 12 表示「12 / 15」；沒有條件時為 null',
    ),
  sortOrder: z.number().int(),
  isOwned: z.boolean(),
});
export type ColorEntryResponse = z.infer<typeof colorEntrySchema>;

export const accessoryEntrySchema = z.object({
  id: itemIdSchema,
  name: z.string(),
  category: accessoryCategorySchema,
  acquire: z
    .enum(['basic', 'goal', 'event'])
    .describe('basic：基本款；goal：目標款（也能用荷包蛋購買）；event：活動款（只在活動期間取得）'),
  price: z.number().int().describe('荷包蛋價格'),
  eventStart: localDateSchema
    .nullable()
    .default(null)
    .describe('活動款的活動第一天（含）；其他類型為 null'),
  eventEnd: localDateSchema
    .nullable()
    .default(null)
    .describe('活動款的活動最後一天（含）；其他類型為 null'),
  isEventActive: z
    .boolean()
    .default(false)
    .describe('活動款目前（依使用者時區）在活動期間內，商店顯示「期間限定」；其他類型為 false'),
  unlockRule: unlockRuleSchema.nullable(),
  progress: z
    .number()
    .int()
    .nullable()
    .describe(
      '目標款條件的目前數值（FR-COIN-16 的計算方式），例如 12 表示「12 / 15」；沒有條件時為 null',
    ),
  sortOrder: z.number().int(),
  isOwned: z.boolean(),
});
export type AccessoryEntryResponse = z.infer<typeof accessoryEntrySchema>;

export const colorListResponseSchema = z.object({ items: z.array(colorEntrySchema) });
export type ColorListResponse = z.infer<typeof colorListResponseSchema>;

export const accessoryListResponseSchema = z.object({ items: z.array(accessoryEntrySchema) });
export type AccessoryListResponse = z.infer<typeof accessoryListResponseSchema>;

// ---------- 錢包與購買 ----------

export const walletSchema = z.object({
  coinBalance: z.number().int().describe('荷包蛋'),
  gemBalance: z.number().int().describe('鹹酥雞'),
});
export type WalletResponse = z.infer<typeof walletSchema>;

export const purchaseRequestSchema = z.object({
  itemKind: z.enum(['accessory', 'color']),
  itemId: itemIdSchema,
  requestId: uuidSchema.describe('同一個請求重送只處理一次（NFR-SHOP-02）'),
});
export type PurchaseRequest = z.infer<typeof purchaseRequestSchema>;

export const purchaseResponseSchema = z.object({
  wallet: walletSchema,
  itemKind: purchaseRequestSchema.shape.itemKind,
  itemId: itemIdSchema,
});
export type PurchaseResponse = z.infer<typeof purchaseResponseSchema>;

// ---------- 鹹酥雞訂單（#216） ----------

export const gemPackSchema = z
  .union([z.literal(30), z.literal(50), z.literal(100), z.literal(150), z.literal(300)])
  .describe('鹹酥雞方案：30、50、100、150、300 個（1 元 = 1 個，FR-SHOP-07）');

export const createGemOrderRequestSchema = z.object({ gems: gemPackSchema });
export type CreateGemOrderRequest = z.infer<typeof createGemOrderRequestSchema>;

export const createGemOrderResponseSchema = z.object({
  orderId: uuidSchema,
  action: z.url().describe('綠界付款頁網址：前端以表單 POST 導向這裡'),
  fields: z
    .record(z.string(), z.string())
    .describe('表單欄位（含 CheckMacValue），逐一放進 hidden input 送出'),
});
export type CreateGemOrderResponse = z.infer<typeof createGemOrderResponseSchema>;

export const gemOrderStatusSchema = z
  .enum(['pending', 'paid', 'failed', 'canceled', 'refunded'])
  .describe('待付款、已付款、付款失敗、已取消、已退款');

export const gemOrderSchema = z.object({
  id: uuidSchema,
  gems: gemPackSchema,
  amountTwd: z.number().int().describe('新台幣'),
  status: gemOrderStatusSchema,
  createdAt: epochMsSchema,
  paidAt: epochMsSchema.nullable(),
});
export type GemOrderResponse = z.infer<typeof gemOrderSchema>;
// ---------- 鹹酥雞兌換（#266） ----------

// PostgreSQL integer 的上限：超過時資料庫無法轉型；實際上限是鹹酥雞餘額，由後端判定
const MAX_INTEGER = 2_147_483_647;

export const exchangeRequestSchema = z.object({
  gems: z
    .number()
    .int()
    .min(1)
    .max(MAX_INTEGER)
    .describe('要兌換的鹹酥雞數量：1 個以上，不超過鹹酥雞餘額（FR-COIN-09）'),
  requestId: uuidSchema.describe(
    '兌換編號：同一個請求重送只兌換一次（NFR-COIN-03），也寫進兩筆流水的 refId',
  ),
});
export type ExchangeRequest = z.infer<typeof exchangeRequestSchema>;

export const exchangeResponseSchema = z.object({ wallet: walletSchema });
export type ExchangeResponse = z.infer<typeof exchangeResponseSchema>;

// ---------- 運動獎勵 ----------

/** 一筆荷包蛋發放（CoinGrant）：運動獎勵、目標獎勵或每週目標獎勵與數量 */
const coinGrantItemSchema = z.object({
  type: z
    .enum(['activity', 'daily_goal', 'weekly_goal'])
    .describe('運動獎勵、目標獎勵或每週目標獎勵（FR-COIN-01、02、28）'),
  amount: z.number().int(),
});
export type CoinGrantItem = z.infer<typeof coinGrantItemSchema>;

export const coinRewardSchema = z
  .object({
    items: z
      .array(coinGrantItemSchema)
      .describe('這筆紀錄發放的荷包蛋；已經發過的（每週目標獎勵是同一週發過的）不再列出'),
    isTooOld: z.boolean().describe('紀錄日期超過最近 7 天，不發放（FR-COIN-04）'),
  })
  .describe('這筆紀錄得到的荷包蛋（FR-COIN-05）');
export type CoinReward = z.infer<typeof coinRewardSchema>;

export const noCoinReward: CoinReward = { items: [], isTooOld: false };

export const coinGrantListQuerySchema = z.object({
  date: localDateSchema.describe(
    '荷包蛋屬於哪一天（紀錄的 localDate）；每週目標獎勵屬於那一週的週一',
  ),
});
export type CoinGrantListQuery = z.infer<typeof coinGrantListQuerySchema>;

export const coinGrantListResponseSchema = z.object({
  items: z
    .array(coinGrantItemSchema)
    .describe('這一天發放的荷包蛋，同一種最多一筆（NFR-COIN-01）；沒有就是空陣列'),
});
export type CoinGrantListResponse = z.infer<typeof coinGrantListResponseSchema>;

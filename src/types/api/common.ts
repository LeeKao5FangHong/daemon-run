// /api/v1 共用的欄位定義。被 Edge Function 匯入，不能使用 Vite 專屬語法或瀏覽器 API。
import { z } from 'zod';

/** 時間點一律用 epoch 毫秒（UTC），由 API 與資料庫的 timestamptz 互轉 */
export const epochMsSchema = z.number().int().nonnegative().describe('epoch 毫秒（UTC）');

/** 使用者時區的日期 YYYY-MM-DD */
export const localDateSchema = z.iso.date().describe('使用者時區的日期（YYYY-MM-DD）');

export const uuidSchema = z.uuid();

/** 分頁：nextCursor 為 null 表示沒有下一頁 */
export const pageQuerySchema = z.object({
  cursor: z.string().optional().describe('上一頁回應的 nextCursor'),
  limit: z.coerce.number().int().min(1).max(50).default(20).describe('每頁筆數，預設 20'),
});

export const idParamSchema = z.object({ id: uuidSchema });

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

/** 以 Unicode 字元計算長度（與資料庫的 char_length 相同，emoji 算一個字） */
export const charCount = (value: string) => [...value].length;

/** 暱稱上限 20 字（暫定，規格沒寫；防止塞入過長內容） */
export const MAX_NICKNAME_LENGTH = 20;

/** 暱稱：去掉前後空白後不可為空，最多 20 字 */
export const nicknameSchema = z
  .string()
  .trim()
  .min(1)
  .refine((value) => charCount(value) <= MAX_NICKNAME_LENGTH)
  .describe('去掉前後空白後 1–20 字');

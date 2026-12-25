// /api/v1/me/access-keys 的請求與回應（#247 個人存取金鑰；規格沒有，皆為暫定）。前後端共用。
// 被 Edge Function 匯入，不能使用 Vite 專屬語法或瀏覽器 API。
import { z } from 'zod';

import { charCount, epochMsSchema } from './common.ts';

/** 金鑰固定的開頭，用來和 Supabase 的 JWT 區分（JWT 以 eyJ 開頭） */
export const ACCESS_KEY_PREFIX = 'drk_';
/** 每人最多同時存在的金鑰數（暫定） */
export const MAX_ACCESS_KEYS = 10;
/** 金鑰名稱上限（暫定） */
export const MAX_ACCESS_KEY_NAME_LENGTH = 40;
/** 可選的有效天數；null 表示不過期（暫定：1、3、15、30、60、90 天或不過期，預設 90 天） */
export const ACCESS_KEY_EXPIRY_DAYS = [1, 3, 15, 30, 60, 90] as const;
export type AccessKeyExpiryDays = (typeof ACCESS_KEY_EXPIRY_DAYS)[number];
export const DEFAULT_ACCESS_KEY_EXPIRY_DAYS = 90;

export const accessKeyNameSchema = z
  .string()
  .trim()
  .min(1)
  .refine((value) => charCount(value) <= MAX_ACCESS_KEY_NAME_LENGTH);

export const createAccessKeyRequestSchema = z.object({
  password: z.string().min(1).describe('目前的登入密碼：建立長期金鑰前重新確認是本人（暫定）'),
  name: accessKeyNameSchema.describe('金鑰名稱，例如「MCP（筆電）」，1–40 字'),
  expiresInDays: z
    .literal(ACCESS_KEY_EXPIRY_DAYS)
    .nullable()
    .default(DEFAULT_ACCESS_KEY_EXPIRY_DAYS)
    .describe('有效天數：1、3、15、30、60、90 或 null（不過期）；沒帶時為 90'),
});
export type CreateAccessKeyRequest = z.infer<typeof createAccessKeyRequestSchema>;

export const accessKeySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  prefix: z.string().describe('明文的開頭幾個字，用來辨認是哪一把；不足以還原金鑰'),
  createdAt: epochMsSchema,
  expiresAt: epochMsSchema.nullable().describe('null 表示不過期'),
  lastUsedAt: epochMsSchema.nullable().describe('null 表示還沒用過'),
});
export type AccessKey = z.infer<typeof accessKeySchema>;

export const accessKeyListResponseSchema = z.object({ items: z.array(accessKeySchema) });
export type AccessKeyListResponse = z.infer<typeof accessKeyListResponseSchema>;

export const createAccessKeyResponseSchema = z.object({
  key: z.string().describe('金鑰明文：只有這次回應會出現，之後無法再取得'),
  item: accessKeySchema,
});
export type CreateAccessKeyResponse = z.infer<typeof createAccessKeyResponseSchema>;

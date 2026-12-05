// /api/v1 的錯誤回應格式（21-supabase-schema design.md「端點錯誤格式統一」）。
// 前後端共用：api 函式用來產生 OpenAPI 文件，前端用來驗證錯誤回應。
// 被 Edge Function 匯入，不能使用 Vite 專屬語法或瀏覽器 API。
import { z } from 'zod';

export const errorCodeSchema = z.enum([
  'duration_too_short',
  'invalid_file_type',
  'invalid_gpx',
  'file_too_large',
  'possible_duplicate',
  'field_read_only',
  'conflict',
  'not_found',
  'invalid_password',
  'unauthorized',
  'invalid_request',
]);
export type ErrorCode = z.infer<typeof errorCodeSchema>;

export const errorResponseSchema = z.object({
  error: z.object({ code: errorCodeSchema }),
});
export type ErrorResponse = z.infer<typeof errorResponseSchema>;

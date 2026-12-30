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
  'invalid_credentials',
  'account_locked',
  'email_taken',
  'email_not_verified',
  'verification_link_invalid',
  'code_invalid',
  'code_expired',
  'profile_required',
  'csrf_rejected',
  'rate_limited',
  'unsubscribe_link_invalid',
  // 使用邀請碼加好友失敗的原因（09-friend/friend.md FR-FRND-02、03）
  'invite_invalid',
  'invite_self',
  'already_friend',
  'blocked_by_me',
  'friend_limit_reached',
  'item_not_owned',
  'already_owned',
  'insufficient_coins',
  'reauth_required',
  'payment_unavailable',
  // 鹹酥雞兌換荷包蛋：鹹酥雞不足（07-character/coins.md FR-COIN-09）
  'insufficient_gems',
  // 個人存取金鑰（#247）：金鑰只能讀；數量達上限
  'access_key_forbidden',
  'access_key_limit_reached',
  'captcha_failed',
  // 送出同意的條款不是目前版本（01-member/consent.md FR-CONS-09）
  'terms_outdated',
]);
export type ErrorCode = z.infer<typeof errorCodeSchema>;

// meta 的 id 讓 OpenAPI 文件把它列成共用元件（components.schemas.ErrorResponse）
export const errorResponseSchema = z
  .object({
    error: z.object({
      code: errorCodeSchema,
      remainingAttempts: z
        .number()
        .int()
        .optional()
        .describe('只有 code_invalid 會帶：驗證碼還能輸錯的次數（AC-AUTH-15）'),
      shortfall: z
        .number()
        .int()
        .optional()
        .describe('只有 insufficient_coins 會帶：還差幾個荷包蛋（FR-SHOP-06）'),
    }),
  })
  .meta({ id: 'ErrorResponse' });
export type ErrorResponse = z.infer<typeof errorResponseSchema>;

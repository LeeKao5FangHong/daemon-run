// 登入後 API 的頻率限制（NFR-COM-13；215-abuse-protection design.md「頻率限制在 requireSession 之後依使用者計次」）。
// 依使用者帳號計次：正式站經 Vercel 轉發，拿不到使用者真正的 IP。
import type { SupabaseClient } from '@supabase/supabase-js';

import { EndpointError } from '../_shared/errors.ts';

export type RateLimitBucket = 'read' | 'write' | 'heavy';
export type RateLimits = Record<RateLimitBucket, number>;

/** 每分鐘上限（暫定，NFR-COM-13）：讀取 120、一般寫入 30、GPX 匯入與 GPS 上傳 10 */
export const DEFAULT_RATE_LIMITS: RateLimits = { read: 120, write: 30, heavy: 10 };

const HEAVY_PATH = /\/activities\/(?:import-gpx|gps)\/?$/;
const READ_METHODS = new Set(['GET', 'HEAD']);

export function rateLimitBucket(method: string, path: string): RateLimitBucket {
  if (HEAVY_PATH.test(path)) return 'heavy';
  if (READ_METHODS.has(method.toUpperCase())) return 'read';
  return 'write';
}

/**
 * 計一次請求；超過上限丟出 rate_limited 並帶 Retry-After 秒數。
 * 計次失敗（資料庫錯誤）時記錄並放行：頻率限制是防濫用的輔助，不讓資料庫的短暫錯誤擋下所有 API
 * （design.md「超過上限回 429 並帶 Retry-After；計次失敗時放行」）。
 */
export async function enforceRateLimit(
  deps: { admin: SupabaseClient; rateLimits: RateLimits },
  method: string,
  path: string,
  userId: string,
): Promise<void> {
  const bucket = rateLimitBucket(method, path);
  const { data, error } = await deps.admin.rpc('consume_api_quota', {
    p_user_id: userId,
    p_bucket: bucket,
    p_limit: deps.rateLimits[bucket],
  });
  if (error) {
    console.error('rate limit counting failed', error.message);
    return;
  }
  const retryAfterSec = typeof data === 'number' ? data : 0;
  if (retryAfterSec > 0) throw new EndpointError('rate_limited', { retryAfterSec });
}

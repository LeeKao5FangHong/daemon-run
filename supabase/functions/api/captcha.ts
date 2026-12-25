// 機器人驗證（NFR-AUTH-07；215-abuse-protection design.md「Turnstile 驗證由 api 函式向 siteverify 確認」）。
// 不使用 Supabase Auth 內建的 [auth.captcha]：它會要求每次密碼登入都附驗證結果，
// 確認目前密碼（verifyPassword）與重設密碼後自動登入就會被擋。
import type { CaptchaAction } from '../../../src/types/api/auth.ts';

export const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
/** Cloudflare 的整合說明以 10 秒為逾時（2026-12-23 讀取） */
const DEFAULT_TIMEOUT_MS = 10_000;
/** Cloudflare 的整合說明：token 超過 2048 字元直接視為無效 */
const MAX_TOKEN_LENGTH = 2048;

export interface CaptchaVerifier {
  /** 通過回傳 true；沒通過、連不上、沒設定 secret 一律回傳 false（design.md「…都視為沒通過」） */
  verify(token: string | undefined, action: CaptchaAction, clientIp?: string): Promise<boolean>;
}

export interface TurnstileOptions {
  secret: string | undefined;
  /** 有設定時，siteverify 回傳的 hostname 必須在清單內；沒設定時不檢查（本機、test:db） */
  hostnames?: string[];
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

interface SiteverifyResponse {
  success?: boolean;
  action?: string;
  hostname?: string;
  /** Cloudflare 測試 secret 的回應會帶 result_with_testing_key，且沒有 action、hostname 固定為 example.com */
  metadata?: { result_with_testing_key?: boolean };
}

export function turnstileVerifier({
  secret,
  hostnames,
  fetchImpl = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: TurnstileOptions): CaptchaVerifier {
  return {
    async verify(token, action, clientIp) {
      if (typeof token !== 'string' || token.length === 0 || token.length > MAX_TOKEN_LENGTH) {
        return false;
      }
      if (!secret) {
        console.error('captcha check failed: TURNSTILE_SECRET_KEY is not set');
        return false;
      }

      const form = new URLSearchParams({ secret, response: token });
      if (clientIp) form.set('remoteip', clientIp);

      let result: SiteverifyResponse;
      try {
        const response = await fetchImpl(SITEVERIFY_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: form.toString(),
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (!response.ok) {
          console.error(`captcha check failed: siteverify responded ${response.status}`);
          return false;
        }
        result = (await response.json()) as SiteverifyResponse;
      } catch (error) {
        // 只記錄錯誤種類，不記錄 token 與 secret
        console.error('captcha check failed: siteverify unreachable', (error as Error)?.name);
        return false;
      }

      if (result.success !== true) return false;
      // 測試 secret（本機、verify 專案）沒有 action 與真正的 hostname，不檢查；正式 secret 不會回傳這個標記
      // （2026-12-23 以 Cloudflare 測試 secret 實測 siteverify）
      if (result.metadata?.result_with_testing_key === true) return true;
      if (result.action !== action) return false;
      if (hostnames?.length && !hostnames.includes(result.hostname ?? '')) return false;
      return true;
    },
  };
}

/** TURNSTILE_HOSTNAMES：逗號分隔，去掉空白與空項目；沒設定時回傳 undefined */
export function hostnamesOf(raw: string | undefined): string[] | undefined {
  const list = raw
    ?.split(',')
    .map((name) => name.trim())
    .filter(Boolean);
  return list?.length ? list : undefined;
}

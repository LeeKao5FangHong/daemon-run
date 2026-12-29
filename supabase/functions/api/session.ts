// 登入憑證與跨站請求防護（21-supabase-schema design.md「登入憑證存在 HttpOnly Cookie，API 自動換新」）。
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import type { Context, MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';

import type { AccessKeyScope } from '../../../src/types/api/accessKeys.ts';
import { EndpointError } from '../_shared/errors.ts';
import { createAuthClient, createUserClient, type ApiDeps } from './deps.ts';
import { allowAccessKeyRequest } from './services/accessKeyRateLimit.ts';
import { recordAccessKeyCall } from './services/accessKeyLogs.ts';
import { accessKeyIdentity, findAccessKeyOwner, isAccessKey } from './services/accessKeys.ts';
import { touchLastSeen } from './services/friends.ts';
import { enforceRateLimit } from './rateLimit.ts';

export const ACCESS_COOKIE = 'dr_access';
export const REFRESH_COOKIE = 'dr_refresh';
export const CSRF_HEADER = 'X-Requested-With';
export const CSRF_VALUE = 'daemon-run';
/**
 * FR-AUTH-07：登入狀態保持「最後一次使用後 30 天」（2026-12-08 使用者決定，64-align-member-api design.md
 * 「登入 30 天以最後一次使用起算」）。每次以 refresh token 換新 session 時重新寫 Cookie，所以 30 天沒有使用才要重新登入。
 */
export const SESSION_MAX_AGE_SEC = 30 * 24 * 60 * 60;

export interface SessionInfo {
  userId: string;
  email: string;
  emailVerified: boolean;
  accessToken: string;
  /** 以使用者 token 建立、受 RLS 限制的 client */
  db: SupabaseClient;
  /** 用個人存取金鑰驗證（#247）：只能呼叫讀取端點，不能管理金鑰 */
  viaAccessKey?: boolean;
}

export interface ApiEnv {
  Variables: { session: SessionInfo };
}

const cookieOptions = {
  path: '/api',
  httpOnly: true,
  secure: true,
  sameSite: 'Lax',
  maxAge: SESSION_MAX_AGE_SEC,
} as const;

export function setSessionCookies(c: Context, session: Session): void {
  setCookie(c, ACCESS_COOKIE, session.access_token, cookieOptions);
  setCookie(c, REFRESH_COOKIE, session.refresh_token, cookieOptions);
}

/** 驗證碼正確後，授權設定新密碼的 Cookie（design.md「驗證碼正確後以短效 Cookie 授權設定新密碼」） */
export const RESET_COOKIE = 'dr_reset';
const RESET_MAX_AGE_SEC = 10 * 60;

export function setResetCookie(c: Context, accessToken: string): void {
  setCookie(c, RESET_COOKIE, accessToken, { ...cookieOptions, maxAge: RESET_MAX_AGE_SEC });
}

export function readResetCookie(c: Context): string | undefined {
  return getCookie(c, RESET_COOKIE);
}

export function clearResetCookie(c: Context): void {
  deleteCookie(c, RESET_COOKIE, { path: cookieOptions.path, secure: true });
}

/**
 * 裝置識別（#40；notification.md「帳號安全通知」）：判斷新裝置登入用，效期 1 年、每次登入延長，登出不清除。
 * 只放隨機值，資料庫存它的雜湊（services/devices.ts）。
 */
export const DEVICE_COOKIE = 'dr_device';
const DEVICE_MAX_AGE_SEC = 365 * 24 * 60 * 60;

export function readDeviceCookie(c: Context): string | undefined {
  return getCookie(c, DEVICE_COOKIE);
}

export function setDeviceCookie(c: Context, token: string): void {
  setCookie(c, DEVICE_COOKIE, token, { ...cookieOptions, maxAge: DEVICE_MAX_AGE_SEC });
}

export function clearSessionCookies(c: Context): void {
  deleteCookie(c, ACCESS_COOKIE, { path: cookieOptions.path, secure: true });
  deleteCookie(c, REFRESH_COOKIE, { path: cookieOptions.path, secure: true });
}

/**
 * 使用者 IP。Supabase 的閘道（Cloudflare）會設定 cf-connecting-ip，並覆寫請求帶來的 X-Forwarded-For，
 * 所以兩者都是實際連線端的 IP，使用者無法偽造（2026-12-06 實測）。test:db 直接呼叫 Hono app，沒有閘道，
 * 改讀測試帶的 X-Forwarded-For。經由轉發層（Vite proxy、Vercel）時，連線端是轉發層本身，見 design.md。
 */
export function clientIpOf(c: Context): string | undefined {
  const connecting = c.req.header('cf-connecting-ip');
  if (connecting) return connecting;
  return c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || undefined;
}

/**
 * 送出請求的前端 origin（瀏覽器的 Origin 標頭），驗證信的連結依它回到同一個前端
 * （111-resend-auth-email design.md「驗證連結依請求來源回到前端」）。只接受 http、https 的 origin；
 * 是否在允許清單內由 Supabase Auth 依 additional_redirect_urls 判斷。
 */
export function requestOriginOf(c: Context): string | undefined {
  const origin = c.req.header('Origin');
  if (!origin) return undefined;
  try {
    const url = new URL(origin);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}

/** 帶上這個請求的使用者 IP 與前端 origin，呼叫 Supabase Auth 時轉送 */
export function requestDeps(deps: ApiDeps, c: Context): ApiDeps {
  return {
    ...deps,
    clientIp: clientIpOf(c),
    requestOrigin: requestOriginOf(c),
    userAgent: c.req.header('User-Agent'),
  };
}

function bearerToken(c: Context): string | undefined {
  return c.req.header('Authorization')?.match(/^Bearer (.+)$/)?.[1];
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
/** 個人存取金鑰可用的方法 */
const READ_METHODS = new Set(['GET', 'HEAD']);

/**
 * 個人存取金鑰可讀的路徑（白名單，預設拒絕，之後新增的端點不會自動開放），依金鑰的範圍分組（#250）：
 * records 運動紀錄、trends 趨勢、tags 標籤。
 * 不開放：個人資料與信箱（/me、/auth）、通知、好友與邀請碼、荷包蛋與角色、已刪除的紀錄、徽章。
 * 目前沒有任何端點回傳 GPS 座標（紀錄詳情只有 hasTrack），activities.test.ts 守住這點。
 */
const ACCESS_KEY_SCOPE_PATHS: Record<AccessKeyScope, readonly RegExp[]> = {
  records: [/^\/activities$/, /^\/activities\/max-distance$/, /^\/activities\/[0-9a-f-]{36}$/i],
  trends: [/^\/trends\/(summary|weekly-kcal|personal-records)$/],
  tags: [/^\/tags$/],
};

function isAccessKeyReadable(path: string, scopes: readonly AccessKeyScope[]): boolean {
  const relative = path.replace(/^\/api\/v1/, '').replace(/\/+$/, '');
  return scopes.some((scope) =>
    ACCESS_KEY_SCOPE_PATHS[scope].some((pattern) => pattern.test(relative)),
  );
}

/**
 * 綠界的付款結果通知與付款完成返回（#216）：由綠界伺服器或瀏覽器跨站送表單，帶不了這個標頭。
 * 這兩個端點不用 Cookie 身分，改用檢查碼驗證，所以不受跨站請求影響。
 */
const CSRF_EXEMPT_PATHS = new Set([
  '/api/v1/payments/ecpay/notify',
  '/api/v1/payments/ecpay/return',
]);

/**
 * 會改變資料的請求要帶 X-Requested-With：其他網站的表單或 fetch 不能自訂這個標頭（不經 CORS 預檢就送不出），
 * 所以擋得下跨站請求。用 Bearer 的請求沒有 Cookie 可被冒用，不檢查。
 */
export const csrfGuard: MiddlewareHandler = async (c, next) => {
  if (SAFE_METHODS.has(c.req.method) || bearerToken(c) || CSRF_EXEMPT_PATHS.has(c.req.path)) {
    return next();
  }
  if (c.req.header(CSRF_HEADER) !== CSRF_VALUE) throw new EndpointError('csrf_rejected');
  return next();
};

/**
 * 需要登入的路由：先用 Bearer 或 access cookie；無效時用 refresh cookie 換新並回寫 Cookie。
 * 用 auth.getUser 向 Supabase Auth 確認，所以登出或改密碼撤銷的 session 會立即失效（AC-AUTH-10、AC-ACC-02）。
 * 確認使用者後依使用者計次，超過每分鐘上限回傳 rate_limited（NFR-COM-13）。
 */
export function requireSession(deps: ApiDeps): MiddlewareHandler<ApiEnv> {
  return async (c, next) => {
    const bearer = bearerToken(c);

    if (bearer && isAccessKey(bearer)) {
      const owner = await findAccessKeyOwner(deps.admin, bearer);
      if (!owner) throw new EndpointError('unauthorized');
      // 找得到金鑰之後的每個結果都記一筆（#251）；找不到的金鑰沒有地方可記
      const log = (status: number) =>
        recordAccessKeyCall(deps.admin, {
          keyId: owner.keyId,
          userId: owner.userId,
          method: c.req.method,
          path: c.req.path,
          status,
          clientIp: clientIpOf(c),
        });
      if (!allowAccessKeyRequest(owner.keyId)) {
        log(429);
        throw new EndpointError('rate_limited');
      }
      // 金鑰只能讀、只能讀白名單內且在範圍內的路徑（#247、#250），在查任何資料之前就擋下
      if (!READ_METHODS.has(c.req.method) || !isAccessKeyReadable(c.req.path, owner.scopes)) {
        log(403);
        throw new EndpointError('access_key_forbidden');
      }
      const identity = await accessKeyIdentity(deps, owner);
      if (!identity) {
        log(401);
        throw new EndpointError('unauthorized');
      }
      c.set('session', {
        userId: owner.userId,
        email: identity.email,
        emailVerified: identity.emailVerified,
        accessToken: identity.accessToken,
        db: createUserClient(deps, identity.accessToken),
        viaAccessKey: true,
      });
      await next();
      log(c.res.status);
      return;
    }

    const token = bearer ?? getCookie(c, ACCESS_COOKIE);

    if (token) {
      const { data, error } = await deps.admin.auth.getUser(token);
      if (!error && data.user) {
        c.set('session', {
          userId: data.user.id,
          email: data.user.email ?? '',
          emailVerified: Boolean(data.user.email_confirmed_at),
          accessToken: token,
          db: createUserClient(deps, token),
        });
        await enforceRateLimit(deps, c.req.method, c.req.path, data.user.id);
        // 好友看到的「上線區間」用（5 分鐘內不重複寫）；失敗不影響請求
        touchLastSeen(c.get('session').db);
        return next();
      }
    }

    const refreshToken = bearer ? undefined : getCookie(c, REFRESH_COOKIE);
    if (refreshToken) {
      const { data, error } = await createAuthClient(requestDeps(deps, c)).auth.refreshSession({
        refresh_token: refreshToken,
      });
      // 頻率限制時保留 Cookie，稍後重試仍可換新，不把使用者登出
      if (error?.status === 429) throw new EndpointError('rate_limited');
      if (!error && data.session && data.user) {
        setSessionCookies(c, data.session);
        c.set('session', {
          userId: data.user.id,
          email: data.user.email ?? '',
          emailVerified: Boolean(data.user.email_confirmed_at),
          accessToken: data.session.access_token,
          db: createUserClient(deps, data.session.access_token),
        });
        await enforceRateLimit(deps, c.req.method, c.req.path, data.user.id);
        touchLastSeen(c.get('session').db);
        return next();
      }
    }

    if (!bearer) clearSessionCookies(c);
    throw new EndpointError('unauthorized');
  };
}

/** 只給本人登入使用的路由（例如金鑰管理）：個人存取金鑰不能用，避免金鑰建立或撤銷金鑰（#247） */
export function requireUserSession(deps: ApiDeps): MiddlewareHandler<ApiEnv> {
  const inner = requireSession(deps);
  return async (c, next) => {
    // 金鑰請求直接拒絕，不必先驗證
    const bearer = bearerToken(c);
    if (bearer && isAccessKey(bearer)) throw new EndpointError('access_key_forbidden');
    return inner(c, next);
  };
}

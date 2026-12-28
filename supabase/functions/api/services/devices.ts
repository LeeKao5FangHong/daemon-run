// 已知裝置與新裝置登入通知（#40；05-notification/notification.md「帳號安全通知」、FR-NOTI-10）。
// 裝置以長期的 HttpOnly Cookie 識別（路由讀寫，見 session.ts），資料庫只存雜湊。
import { notifyAccountSecurity } from '../../_shared/accountSecurity.ts';
import type { ApiDeps } from '../deps.ts';

const TOKEN_BYTES = 32;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** 新的裝置識別：32 bytes 隨機值，base64url（43 字元） */
export function newDeviceToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(TOKEN_BYTES));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

/** Cookie 帶來的值格式不對時當作沒有，換一個新的 */
export function deviceTokenOrNew(cookieValue: string | undefined): string {
  return cookieValue && TOKEN_PATTERN.test(cookieValue) ? cookieValue : newDeviceToken();
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

const BROWSERS: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, 'Edge'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/(Firefox|FxiOS)\//, 'Firefox'],
  [/(Chrome|CriOS)\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];

const UNKNOWN_DEVICE = '未知的裝置';

const SYSTEMS: [RegExp, string][] = [
  [/iPhone|iPod/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/Mac OS X|Macintosh/, 'macOS'],
  [/CrOS/, 'ChromeOS'],
  [/Linux/, 'Linux'],
];

/**
 * User-Agent 轉成「裝置或作業系統・瀏覽器」，例如 Windows・Chrome、iPhone・Safari（照 Penpot 27-04c2）；
 * 認不出來時寫「未知的裝置」
 */
export function deviceLabelOf(userAgent: string | undefined): string {
  if (!userAgent) return UNKNOWN_DEVICE;
  const browser = BROWSERS.find(([pattern]) => pattern.test(userAgent))?.[1];
  const system = SYSTEMS.find(([pattern]) => pattern.test(userAgent))?.[1];
  if (!browser && !system) return UNKNOWN_DEVICE;
  return [system, browser].filter(Boolean).join('・');
}

/** 手機（iPhone、iPad、Android）或電腦；認不出來時當作電腦 */
export function deviceKindOf(userAgent: string | undefined): 'desktop' | 'mobile' {
  return userAgent && /iPhone|iPod|iPad|Android/.test(userAgent) ? 'mobile' : 'desktop';
}

export interface SignInDevice {
  userId: string;
  email: string;
  /** 這次登入要寫回 Cookie 的裝置識別 */
  token: string;
  /** 密碼登入時 true；點驗證連結的第一次登入只登記、不通知 */
  notifyIfNew: boolean;
}

/**
 * 登記這次登入的裝置，不認得且帳號原本已有其他裝置時發新裝置通知（AC-NOTI-09..11）。
 * 登入此時已經成功，失敗只記錄，不影響登入。
 */
export async function recordSignInDevice(
  deps: ApiDeps,
  { userId, email, token, notifyIfNew }: SignInDevice,
): Promise<void> {
  const label = deviceLabelOf(deps.userAgent);
  let isNew: boolean;
  try {
    const { data, error } = await deps.admin.rpc('register_login_device', {
      p_user_id: userId,
      p_token_hash: await sha256Hex(token),
      p_label: label,
    });
    if (error) throw error;
    isNew = data === true;
  } catch (error) {
    console.error('register login device failed', error);
    return;
  }
  if (isNew && notifyIfNew) {
    await notifyAccountSecurity(deps, {
      userId,
      email,
      kind: 'new_device',
      deviceLabel: label,
      deviceKind: deviceKindOf(deps.userAgent),
    });
  }
}

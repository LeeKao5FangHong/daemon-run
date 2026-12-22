// 登入相關的路徑與導頁規則，AuthGuard、LoginPage、LogoutButton 與註冊、忘記密碼頁共用
// 網址規格沒有定（28-email-auth design.md「第 5 組依 #70 的 API 串接」）
import type { CurrentUser } from '@/lib/auth';

export const LOGIN_PATH = '/login';
/** 未登入開啟 App 先看到的歡迎畫面（FR-AUTH-14） */
export const WELCOME_PATH = '/welcome';
/** 歡迎畫面按「開始」後的入口畫面：新玩家或登入 */
export const ENTRY_PATH = '/welcome/entry';
export const REGISTER_PATH = '/register';
/** 註冊第二步「建立角色」 */
export const REGISTER_PROFILE_PATH = '/register/profile';
export const FORGOT_PASSWORD_PATH = '/forgot-password';
export const VERIFY_CODE_PATH = '/forgot-password/verify';
export const RESET_PASSWORD_PATH = '/forgot-password/reset';

/** 登入後要去的頁面：還沒建立角色先去建立角色；否則回 AuthGuard 記下的原頁面，沒有就回首頁 */
export function redirectPathAfterLogin(state: unknown, user?: CurrentUser): string {
  if (user && !user.hasProfile) return REGISTER_PROFILE_PATH;
  if (typeof state === 'object' && state !== null && 'from' in state) {
    const { from } = state as { from?: { pathname?: unknown } };
    if (typeof from?.pathname === 'string' && from.pathname !== LOGIN_PATH) return from.pathname;
  }
  return '/';
}

/** 忘記密碼流程在頁面之間用 router state 傳遞信箱；重新整理後就沒有了 */
export type ResetFlowState = { email: string };

export function readResetFlowEmail(state: unknown): string | undefined {
  if (typeof state === 'object' && state !== null && 'email' in state) {
    const { email } = state as { email?: unknown };
    if (typeof email === 'string' && email !== '') return email;
  }
  return undefined;
}

/** 導回登入頁時要顯示的提示，例如驗證碼失效（AC-AUTH-12）、密碼已重設（AC-AUTH-13） */
export type LoginNotice = { message: string; tone: 'success' | 'error' };

export function readLoginNotice(state: unknown): LoginNotice | undefined {
  if (typeof state === 'object' && state !== null && 'notice' in state) {
    const { notice } = state as { notice?: Partial<LoginNotice> };
    if (
      typeof notice?.message === 'string' &&
      (notice.tone === 'success' || notice.tone === 'error')
    ) {
      return { message: notice.message, tone: notice.tone };
    }
  }
  return undefined;
}

// 清除登入狀態時要在登入頁顯示的提示（刪除帳號，AC-ACC-03）。
// 清除後由 AuthGuard 導向登入頁，location.state 帶不過去，先放這裡；登入頁讀過就清掉
let pendingLoginNotice: LoginNotice | undefined;

export function setPendingLoginNotice(notice: LoginNotice) {
  pendingLoginNotice = notice;
}

export function peekPendingLoginNotice(): LoginNotice | undefined {
  return pendingLoginNotice;
}

export function clearPendingLoginNotice() {
  pendingLoginNotice = undefined;
}

/** 遮罩信箱，畫面只顯示前兩個字與網域，例如 es***@mail.com（AC-AUTH-11） */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at <= 0) return email;
  const local = email.slice(0, at);
  const visible = local.length > 2 ? local.slice(0, 2) : local.slice(0, 1);
  return `${visible}***${email.slice(at)}`;
}

/** 建立角色完成後進首頁時帶的 router state，AddToHomePrompt 看到就跳出加到主畫面教學（FR-AUTH-13） */
export type JustRegisteredState = { justRegistered: true };

export function readJustRegistered(state: unknown): boolean {
  return (
    typeof state === 'object' &&
    state !== null &&
    'justRegistered' in state &&
    (state as { justRegistered?: unknown }).justRegistered === true
  );
}

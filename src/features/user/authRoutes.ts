// 登入相關的路徑與導頁規則，AuthGuard、LoginPage、LogoutButton 與註冊頁共用
import type { CurrentUser } from '@/lib/auth';

export const LOGIN_PATH = '/login';
/** 註冊第二步「建立角色」（28-email-auth design.md「第 5 組依 #70 的 API 串接」，網址規格沒有定） */
export const REGISTER_PROFILE_PATH = '/register/profile';

/** 登入後要去的頁面：還沒建立角色先去建立角色；否則回 AuthGuard 記下的原頁面，沒有就回首頁 */
export function redirectPathAfterLogin(state: unknown, user?: CurrentUser): string {
  if (user && !user.hasProfile) return REGISTER_PROFILE_PATH;
  if (typeof state === 'object' && state !== null && 'from' in state) {
    const { from } = state as { from?: { pathname?: unknown } };
    if (typeof from?.pathname === 'string' && from.pathname !== LOGIN_PATH) return from.pathname;
  }
  return '/';
}

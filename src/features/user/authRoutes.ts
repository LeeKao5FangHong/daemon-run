// 登入相關的路徑與導頁規則，AuthGuard、LoginPage、LogoutButton 共用

export const LOGIN_PATH = '/login';

/** 登入後要去的頁面：AuthGuard 記下的原頁面，沒有就回首頁 */
export function redirectPathAfterLogin(state: unknown): string {
  if (typeof state === 'object' && state !== null && 'from' in state) {
    const { from } = state as { from?: { pathname?: unknown } };
    if (typeof from?.pathname === 'string' && from.pathname !== LOGIN_PATH) return from.pathname;
  }
  return '/';
}

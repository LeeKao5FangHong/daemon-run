// Google 登入（FR-AUTH-12、17..21；#253）。流程由後端掌控，前端拿不到任何 token（NFR-AUTH-04）：
// start 產生 PKCE 驗證值存進短效 HttpOnly Cookie，導向 Supabase 的 Google 授權；
// callback 用授權碼加驗證值換 session，再寫成和密碼登入相同的 Cookie。
// 驗證值只在發起登入的那個瀏覽器的 Cookie 裡，別人拿到授權碼也換不了 session（同時擋下登入 CSRF）。
import type { Session, User } from '@supabase/supabase-js';

import { charCount, MAX_NICKNAME_LENGTH } from '../../../../src/types/api/common.ts';
import { authRequestHeaders, type ApiDeps } from '../deps.ts';
import { hasProfile } from './account.ts';
import { toCurrentUser, type SignedIn } from './auth.ts';

function base64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

/** PKCE 的驗證值：32 bytes 隨機值，base64url（43 字元） */
export function newCodeVerifier(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function codeChallengeOf(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}

/** Supabase Auth 的 Google 授權網址；授權完成後 Supabase 帶著授權碼回到 redirectTo（要在 Redirect URLs 允許清單內） */
export function googleAuthorizeUrl(
  deps: Pick<ApiDeps, 'url'>,
  redirectTo: string,
  codeChallenge: string,
): string {
  const url = new URL(`${deps.url}/auth/v1/authorize`);
  url.searchParams.set('provider', 'google');
  url.searchParams.set('redirect_to', redirectTo);
  url.searchParams.set('code_challenge', codeChallenge);
  url.searchParams.set('code_challenge_method', 's256');
  return url.toString();
}

/** 前端網站的 origin 是否可信：只回到自己的網站，不能被導去別人的網址 */
export function isTrustedFrontendOrigin(origin: string, appUrl: string | undefined): boolean {
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  if (url.origin !== origin) return false;
  if (appUrl && url.origin === new URL(appUrl).origin) return true;
  if (url.protocol === 'http:') return url.hostname === 'localhost';
  if (url.protocol !== 'https:') return false;
  return (
    url.hostname === 'daemon-run.app' ||
    url.hostname.endsWith('.daemon-run.app') ||
    // Vercel 預覽網址：daemon-run-git-<分支>-<hash>-boolenbooms-projects.vercel.app
    /^[a-z0-9-]+-boolenbooms-projects\.vercel\.app$/.test(url.hostname)
  );
}

/** 用授權碼換 session；碼無效、過期或驗證值不符回傳 null */
export async function exchangeGoogleCode(
  deps: ApiDeps,
  code: string,
  codeVerifier: string,
): Promise<Session | null> {
  const { key, headers } = authRequestHeaders(deps);
  const response = await fetch(`${deps.url}/auth/v1/token?grant_type=pkce`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: key, ...headers },
    body: JSON.stringify({ auth_code: code, code_verifier: codeVerifier }),
  });
  if (!response.ok) {
    // 只記錯誤的代碼與說明文字，不記授權碼、驗證值與金鑰
    const failure = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    console.error('google code exchange rejected', response.status, {
      error_code: failure.error_code,
      msg: failure.msg,
      message: failure.message,
      hint: failure.hint,
      error: failure.error,
      error_description: failure.error_description,
    });
    return null;
  }
  const body = (await response.json()) as Partial<Session>;
  if (!body.access_token || !body.refresh_token || !body.user?.id) {
    console.error('google code exchange returned no session');
    return null;
  }
  return body as Session;
}

/** 暱稱：Google 的名稱（最多 20 字），沒有就用信箱 @ 前面的部分，再沒有就用「玩家」 */
export function nicknameFromGoogle(user: Pick<User, 'email' | 'user_metadata'>): string {
  const metadata = user.user_metadata ?? {};
  const candidates = [metadata.full_name, metadata.name, user.email?.split('@')[0]];
  for (const candidate of candidates) {
    if (typeof candidate !== 'string') continue;
    const trimmed = candidate.trim();
    if (trimmed === '') continue;
    return [...trimmed].slice(0, MAX_NICKNAME_LENGTH).join('').trim() || '玩家';
  }
  return '玩家';
}

/** 建立角色（createProfile）沿用 user metadata 的暱稱；Google 帳號沒有，這裡補上，已經有的不動 */
async function ensureNickname(deps: ApiDeps, user: User): Promise<void> {
  const existing = user.user_metadata?.nickname;
  if (typeof existing === 'string' && existing.trim() !== '' && charCount(existing.trim()) > 0) {
    return;
  }
  const { error } = await deps.admin.auth.admin.updateUserById(user.id, {
    user_metadata: { ...user.user_metadata, nickname: nicknameFromGoogle(user) },
  });
  if (error) throw error;
}

/**
 * 換到 session 之後的檢查（FR-AUTH-17）：Google 沒有回報信箱已驗證就不登入，
 * 避免用未驗證的信箱接管既有帳號；回傳 null 並撤銷剛換到的 session。
 */
export async function finishGoogleSignIn(
  deps: ApiDeps,
  session: Session,
): Promise<SignedIn | null> {
  const { user } = session;
  if (!user.email || !user.email_confirmed_at) {
    const { error } = await deps.admin.auth.admin.signOut(session.access_token, 'local');
    if (error) console.error('google sign-out of unverified session failed', error.message);
    return null;
  }
  await ensureNickname(deps, user);
  return {
    user: toCurrentUser(user, await hasProfile(deps.admin, user.id)),
    session,
  };
}

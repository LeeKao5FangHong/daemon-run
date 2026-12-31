// 不連網路的測試：Google 登入的導向、回呼與失敗處理（AC-AUTH-23、26、28；FR-AUTH-12、17..21）。
// Supabase 的授權碼交換用假的 fetch，資料庫用假的 admin。
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createApp } from './app.ts';
import type { ApiDeps } from './deps.ts';
import { currentUserOf } from './services/auth.ts';
import {
  codeChallengeOf,
  isTrustedFrontendOrigin,
  newCodeVerifier,
  nicknameFromGoogle,
} from './services/googleAuth.ts';

const ORIGIN = 'https://beta.daemon-run.app';
const SUPABASE = 'https://project.supabase.co';
const CALLBACK = '/api/v1/auth/google/callback';

interface FakeOptions {
  hasProfile?: boolean;
  userMetadata?: Record<string, unknown>;
}

function fakeAdmin({ hasProfile = false }: FakeOptions = {}) {
  const calls = { updateUser: vi.fn(), signOut: vi.fn(), registerDevice: vi.fn() };
  const admin = {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: hasProfile ? { id: 'u1' } : null }),
          // 同意紀錄：都還沒同意過（FR-CONS-08）
          returns: async () => ({ data: [], error: null }),
        }),
      }),
    }),
    rpc: async (name: string, args: unknown) => {
      if (name === 'register_login_device') calls.registerDevice(args);
      // 用 Google 建立的帳號：沒有密碼、已連接 Google（FR-ACC-14）
      if (name === 'auth_sign_in_methods') {
        return { data: [{ has_password: false, google_linked: true }], error: null };
      }
      return { data: false, error: null };
    },
    auth: {
      admin: {
        updateUserById: async (...args: unknown[]) => {
          calls.updateUser(...args);
          return { error: null };
        },
        signOut: async (...args: unknown[]) => {
          calls.signOut(...args);
          return { error: null };
        },
      },
    },
  } as unknown as SupabaseClient;
  return { admin, calls };
}

function appWith(options: FakeOptions = {}) {
  const { admin, calls } = fakeAdmin(options);
  const deps: ApiDeps = {
    url: SUPABASE,
    anonKey: 'anon',
    admin,
    mail: { signUp: vi.fn(), resendSignup: vi.fn(), sendPasswordResetCode: vi.fn() },
    email: { send: vi.fn() },
    captcha: { verify: async () => false },
    rateLimits: { read: 1, write: 1, heavy: 1 },
  };
  return { app: createApp(deps), calls };
}

function tokenResponse(userOverrides: Record<string, unknown> = {}) {
  return new Response(
    JSON.stringify({
      access_token: 'access-1',
      refresh_token: 'refresh-1',
      user: {
        id: 'u1',
        email: 'player@gmail.com',
        email_confirmed_at: '2026-12-25T00:00:00Z',
        user_metadata: { full_name: '小明' },
        ...userOverrides,
      },
    }),
    { status: 200 },
  );
}

const cookieHeader = { Cookie: 'dr_oauth_v=verifier-123; dr_oauth_o=' + ORIGIN };

afterEach(() => vi.unstubAllGlobals());

describe('GET /auth/google/start', () => {
  it('AC-AUTH-23: 導向 Google 授權，驗證值只放在 HttpOnly Cookie', async () => {
    const { app } = appWith();
    const response = await app.request('/api/v1/auth/google/start', {
      headers: { Referer: `${ORIGIN}/login` },
    });

    expect(response.status).toBe(302);
    const location = new URL(response.headers.get('Location') ?? '');
    expect(location.origin + location.pathname).toBe(`${SUPABASE}/auth/v1/authorize`);
    expect(location.searchParams.get('provider')).toBe('google');
    expect(location.searchParams.get('redirect_to')).toBe(`${ORIGIN}${CALLBACK}`);
    expect(location.searchParams.get('code_challenge_method')).toBe('s256');

    const cookies = response.headers.getSetCookie().join('\n');
    const verifier = /dr_oauth_v=([^;]+)/.exec(cookies)?.[1] ?? '';
    expect(verifier).toHaveLength(43);
    expect(location.searchParams.get('code_challenge')).toBe(await codeChallengeOf(verifier));
    expect(cookies).toMatch(/dr_oauth_v=[^\n]*HttpOnly/i);
    expect(cookies).toContain('Max-Age=600');
    expect(location.toString()).not.toContain(verifier);
  });

  it('不認得的來源網站不能發起登入', async () => {
    const { app } = appWith();
    const response = await app.request('/api/v1/auth/google/start', {
      headers: { Referer: 'https://evil.example/login' },
    });

    expect(response.status).toBe(400);
    expect(response.headers.get('Set-Cookie')).toBeNull();
  });
});

describe('GET /auth/google/callback', () => {
  it('AC-AUTH-23、FR-AUTH-18: 第一次登入寫入登入 Cookie、補上暱稱，並導向建立角色', async () => {
    const fetchMock = vi.fn(async () => tokenResponse());
    vi.stubGlobal('fetch', fetchMock);
    const { app, calls } = appWith({ hasProfile: false });

    const response = await app.request(`${CALLBACK}?code=abc`, {
      headers: cookieHeader,
    });

    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe(`${ORIGIN}/register/profile`);
    const cookies = response.headers.getSetCookie().join('\n');
    expect(cookies).toMatch(/dr_access=access-1[^\n]*HttpOnly/i);
    expect(cookies).toContain('dr_refresh=refresh-1');
    expect(cookies).toContain('dr_device=');
    expect(calls.updateUser).toHaveBeenCalledWith('u1', {
      user_metadata: { full_name: '小明', nickname: '小明' },
    });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${SUPABASE}/auth/v1/token?grant_type=pkce`);
    expect(JSON.parse(init.body as string)).toEqual({
      auth_code: 'abc',
      code_verifier: 'verifier-123',
    });
  });

  it('AC-AUTH-24、FR-AUTH-17: 已有帳號且建立過角色的人導向首頁，原本的暱稱不被蓋掉', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => tokenResponse({ user_metadata: { nickname: '老玩家', full_name: 'X' } })),
    );
    const { app, calls } = appWith({ hasProfile: true });

    const response = await app.request(`${CALLBACK}?code=abc`, { headers: cookieHeader });

    expect(response.headers.get('Location')).toBe(`${ORIGIN}/`);
    expect(calls.updateUser).not.toHaveBeenCalled();
    expect(calls.registerDevice).toHaveBeenCalledOnce();
  });

  it('AC-AUTH-26、FR-AUTH-19: 使用者取消授權時回登入頁，不登入', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { app } = appWith();

    const response = await app.request(`${CALLBACK}?error=access_denied`, {
      headers: cookieHeader,
    });

    expect(response.headers.get('Location')).toBe(`${ORIGIN}/login?google=failed`);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(response.headers.getSetCookie().join('\n')).not.toContain('dr_access=');
  });

  it('FR-AUTH-19: 沒有驗證值 Cookie（不是這個瀏覽器發起的）就不換 session', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { app } = appWith();

    const response = await app.request(`${CALLBACK}?code=abc`, {
      headers: { Cookie: `dr_oauth_o=${ORIGIN}` },
    });

    expect(response.headers.get('Location')).toBe(`${ORIGIN}/login?google=failed`);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('FR-AUTH-19: 授權碼換不到 session 時回登入頁', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 400 })),
    );
    const { app } = appWith();

    const response = await app.request(`${CALLBACK}?code=bad`, { headers: cookieHeader });

    expect(response.headers.get('Location')).toBe(`${ORIGIN}/login?google=failed`);
    expect(response.headers.getSetCookie().join('\n')).not.toContain('dr_access=');
  });

  it('FR-AUTH-17: Google 沒有回報信箱已驗證時不登入，並撤銷剛換到的 session', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => tokenResponse({ email_confirmed_at: null })),
    );
    const { app, calls } = appWith();

    const response = await app.request(`${CALLBACK}?code=abc`, { headers: cookieHeader });

    expect(response.headers.get('Location')).toBe(`${ORIGIN}/login?google=failed`);
    expect(calls.signOut).toHaveBeenCalledWith('access-1', 'local');
    expect(response.headers.getSetCookie().join('\n')).not.toContain('dr_access=');
  });

  it('驗證值只能用一次：回呼後兩個暫存 Cookie 都被清掉', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => tokenResponse()),
    );
    const { app } = appWith();

    const response = await app.request(`${CALLBACK}?code=abc`, { headers: cookieHeader });

    const cookies = response.headers.getSetCookie().join('\n');
    expect(cookies).toMatch(/dr_oauth_v=;/);
    expect(cookies).toMatch(/dr_oauth_o=;/);
  });
});

describe('Google 登入的小工具', () => {
  it('isTrustedFrontendOrigin 只接受自己的網站', () => {
    expect(isTrustedFrontendOrigin('https://beta.daemon-run.app', undefined)).toBe(true);
    expect(isTrustedFrontendOrigin('http://localhost:5173', undefined)).toBe(true);
    expect(
      isTrustedFrontendOrigin(
        'https://daemon-run-git-fix-208-x-boolenbooms-projects.vercel.app',
        undefined,
      ),
    ).toBe(true);
    expect(isTrustedFrontendOrigin('https://evil.example', undefined)).toBe(false);
    expect(isTrustedFrontendOrigin('https://daemon-run.app.evil.example', undefined)).toBe(false);
    expect(isTrustedFrontendOrigin('http://beta.daemon-run.app', undefined)).toBe(false);
    expect(isTrustedFrontendOrigin('https://evil.example', 'https://evil.example')).toBe(true);
  });

  it('驗證值是 43 字元的 base64url，每次不同', () => {
    const first = newCodeVerifier();
    expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(newCodeVerifier()).not.toBe(first);
  });

  it('暱稱：Google 名稱最多 20 字，沒有名稱用信箱前段，都沒有用「玩家」', () => {
    expect(nicknameFromGoogle({ email: 'a@b.c', user_metadata: { full_name: '  小明  ' } })).toBe(
      '小明',
    );
    expect(nicknameFromGoogle({ email: 'a@b.c', user_metadata: { name: 'x'.repeat(30) } })).toBe(
      'x'.repeat(20),
    );
    expect(nicknameFromGoogle({ email: 'player@gmail.com', user_metadata: {} })).toBe('player');
    expect(nicknameFromGoogle({ email: undefined, user_metadata: {} })).toBe('玩家');
  });
});

describe('Google 重新確認身分（FR-ACC-14）', () => {
  const reauthCookie = (access: string) => ({
    Cookie: `${cookieHeader.Cookie}; dr_oauth_p=delete; dr_access=${access}`,
  });
  // 只有內容的 token；sub 是登入中的使用者
  const accessOf = (sub: string) => `h.${btoa(JSON.stringify({ sub })).replaceAll('=', '')}.s`;

  it('start 帶 reauth=delete 時記下目的', async () => {
    const { app } = appWith();
    const response = await app.request('/api/v1/auth/google/start?reauth=delete', {
      headers: { Referer: `${ORIGIN}/profile` },
    });

    expect(response.status).toBe(302);
    expect(response.headers.getSetCookie().join('\n')).toMatch(/dr_oauth_p=delete/);
  });

  it('AC-ACC-25 同一個帳號確認成功：換新登入 Cookie，回設定頁，不發新裝置通知', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => tokenResponse()),
    );
    const { app, calls } = appWith();

    const response = await app.request(`${CALLBACK}?code=abc`, {
      headers: reauthCookie(accessOf('u1')),
    });

    expect(response.headers.get('Location')).toBe(`${ORIGIN}/profile?reauth=delete`);
    expect(response.headers.getSetCookie().join('\n')).toContain('dr_access=access-1');
    expect(calls.registerDevice).not.toHaveBeenCalled();
    expect(calls.updateUser).not.toHaveBeenCalled();
  });

  it('AC-ACC-25 Google 帳號和登入中的帳號不同：失敗，不換登入', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => tokenResponse()),
    );
    const { app } = appWith();

    const response = await app.request(`${CALLBACK}?code=abc`, {
      headers: reauthCookie(accessOf('someone-else')),
    });

    expect(response.headers.get('Location')).toBe(`${ORIGIN}/profile?reauth=failed`);
    expect(response.headers.getSetCookie().join('\n')).not.toContain('dr_access=');
  });

  it('AC-ACC-25 沒有登入中的帳號，或使用者取消：失敗', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => tokenResponse()),
    );
    const { app } = appWith();

    const noSession = await app.request(`${CALLBACK}?code=abc`, {
      headers: { Cookie: `${cookieHeader.Cookie}; dr_oauth_p=delete` },
    });
    const cancelled = await app.request(`${CALLBACK}?error=access_denied`, {
      headers: reauthCookie(accessOf('u1')),
    });

    expect(noSession.headers.get('Location')).toBe(`${ORIGIN}/profile?reauth=failed`);
    expect(cancelled.headers.get('Location')).toBe(`${ORIGIN}/profile?reauth=failed`);
  });
});

describe('currentUserOf', () => {
  it('AC-ACC-24 回傳帳號有沒有密碼、有沒有連 Google', async () => {
    const { admin } = fakeAdmin({ hasProfile: true });
    const deps = { admin } as unknown as ApiDeps;

    const user = await currentUserOf(deps, {
      id: 'u1',
      email: 'ming@example.com',
      email_confirmed_at: '2026-12-26T00:00:00Z',
    });

    expect(user).toEqual({
      id: 'u1',
      email: 'ming@example.com',
      emailVerified: true,
      hasProfile: true,
      hasPassword: false,
      googleLinked: true,
      pendingConsents: ['privacy', 'terms', 'location'],
    });
  });
});

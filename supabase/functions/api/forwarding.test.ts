// Auth 頻率限制依使用者 IP 計算（design.md「Auth 頻率限制依使用者 IP 計算」）：不連網路的部分
import { Hono } from 'hono';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { authSecretKey, createAuthClient, supabaseMail } from './deps.ts';
import { clientIpOf, requestOriginOf } from './session.ts';

afterEach(() => {
  vi.unstubAllGlobals();
});

function ipApp() {
  const app = new Hono();
  app.get('/ip', (c) => c.json({ ip: clientIpOf(c) ?? null }));
  return app;
}

async function sentHeaders(target: Parameters<typeof createAuthClient>[0]): Promise<Headers> {
  const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  await createAuthClient(target).auth.resetPasswordForEmail('someone@example.com');
  const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
  return new Headers(init.headers);
}

const base = { url: 'https://example.supabase.co', anonKey: 'anon-key' };

describe('client IP', () => {
  it('prefers cf-connecting-ip set by the Supabase gateway', async () => {
    const response = await ipApp().request('/ip', {
      headers: { 'cf-connecting-ip': '198.51.100.7', 'X-Forwarded-For': '203.0.113.1, 10.0.0.1' },
    });

    expect(await response.json()).toEqual({ ip: '198.51.100.7' });
  });

  it('falls back to the first X-Forwarded-For value (test:db calls the app directly)', async () => {
    const response = await ipApp().request('/ip', {
      headers: { 'X-Forwarded-For': '203.0.113.1, 10.0.0.1' },
    });

    expect(await response.json()).toEqual({ ip: '203.0.113.1' });
  });
});

describe('calls to Supabase Auth', () => {
  it('forwards the client IP with the secret key when one is configured', async () => {
    const headers = await sentHeaders({
      ...base,
      secretKey: 'sb_secret_example',
      clientIp: '198.51.100.7',
    });

    expect(headers.get('apikey')).toBe('sb_secret_example');
    expect(headers.get('sb-forwarded-for')).toBe('198.51.100.7');
  });

  it('keeps the anon key and sends no forwarded IP without a secret key', async () => {
    const headers = await sentHeaders({ ...base, clientIp: '198.51.100.7' });

    expect(headers.get('apikey')).toBe('anon-key');
    expect(headers.has('sb-forwarded-for')).toBe(false);
  });
});

// 驗證連結依請求來源回到前端（111-resend-auth-email design.md「驗證連結依請求來源回到前端」）
function originApp() {
  const app = new Hono();
  app.get('/origin', (c) => c.json({ origin: requestOriginOf(c) ?? null }));
  return app;
}

describe('request origin', () => {
  it.each([
    ['https://daemon-run.vercel.app', 'https://daemon-run.vercel.app'],
    ['http://localhost:5173', 'http://localhost:5173'],
    ['null', null],
    ['javascript:alert(1)', null],
    [undefined, null],
  ])('request origin accepts only http and https origins：%s', async (origin, expected) => {
    const response = await originApp().request('/origin', {
      headers: origin === undefined ? {} : { Origin: origin },
    });

    expect(await response.json()).toEqual({ origin: expected });
  });

  it.each([
    [{ 'X-Client-Origin': 'https://beta.daemon-run.app' }, 'https://beta.daemon-run.app'],
    [{ 'X-Client-Origin': 'javascript:alert(1)' }, null],
    [
      { Origin: 'http://localhost:5173', 'X-Client-Origin': 'https://beta.daemon-run.app' },
      'http://localhost:5173',
    ],
  ])(
    'App without Origin sends X-Client-Origin; Origin wins when both exist：%o',
    async (headers, expected) => {
      const response = await originApp().request('/origin', { headers });

      expect(await response.json()).toEqual({ origin: expected });
    },
  );
});

/** 以假的 fetch 執行寄信操作，回傳送到 Supabase Auth 的網址 */
async function sentUrls(send: (mail: ReturnType<typeof supabaseMail>) => Promise<void>) {
  const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  await send(supabaseMail(base));
  return fetchMock.mock.calls.map((call) => new URL((call as unknown as [string])[0]));
}

describe('verification email redirect', () => {
  it('AC-AUTH-06 sign-up and resend pass the request origin to Supabase Auth as redirect_to', async () => {
    const urls = await sentUrls(async (mail) => {
      await mail.signUp(
        { email: 'someone@example.com', password: 'correct-pass1', nickname: '新朋友' },
        undefined,
        'https://daemon-run.vercel.app',
      );
      await mail.resendSignup('someone@example.com', undefined, 'https://daemon-run.vercel.app');
    });

    expect(urls.map((url) => url.searchParams.get('redirect_to'))).toEqual([
      'https://daemon-run.vercel.app',
      'https://daemon-run.vercel.app',
    ]);
  });

  it('sends no redirect_to without a request origin, so Supabase Auth uses the site URL', async () => {
    const urls = await sentUrls(async (mail) => {
      await mail.signUp({
        email: 'someone@example.com',
        password: 'correct-pass1',
        nickname: '新朋友',
      });
      await mail.resendSignup('someone@example.com');
    });

    expect(urls.map((url) => url.searchParams.has('redirect_to'))).toEqual([false, false]);
  });
});

function envOf(values: Record<string, string>) {
  return { get: (name: string) => values[name] };
}

describe('secret key source', () => {
  it('prefers AUTH_SECRET_KEY', () => {
    expect(
      authSecretKey(
        envOf({
          AUTH_SECRET_KEY: 'sb_secret_a',
          SUPABASE_SECRET_KEYS: '{"default":"sb_secret_b"}',
        }),
      ),
    ).toBe('sb_secret_a');
  });

  it('falls back to the default key Supabase injects into Edge Functions', () => {
    expect(authSecretKey(envOf({ SUPABASE_SECRET_KEYS: '{"default":"sb_secret_b"}' }))).toBe(
      'sb_secret_b',
    );
    expect(authSecretKey(envOf({ SUPABASE_SECRET_KEYS: '{"server":"sb_secret_c"}' }))).toBe(
      'sb_secret_c',
    );
  });

  it('ignores missing or malformed values', () => {
    expect(authSecretKey(envOf({}))).toBeUndefined();
    expect(authSecretKey(envOf({ SUPABASE_SECRET_KEYS: 'not json' }))).toBeUndefined();
    expect(authSecretKey(envOf({ SUPABASE_SECRET_KEYS: '{"default":"anon"}' }))).toBeUndefined();
  });
});

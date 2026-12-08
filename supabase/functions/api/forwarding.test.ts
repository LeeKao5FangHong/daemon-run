// Auth 頻率限制依使用者 IP 計算（design.md「Auth 頻率限制依使用者 IP 計算」）：不連網路的部分
import { Hono } from 'hono';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { authSecretKey, createAuthClient } from './deps.ts';
import { clientIpOf } from './session.ts';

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

// Turnstile 驗證器（215-abuse-protection design.md「Turnstile 驗證由 api 函式向 siteverify 確認」、
// 「驗證失敗、Turnstile 連不上、沒設定 secret 都視為沒通過」）：不連網路的部分
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SITEVERIFY_URL, turnstileVerifier } from './captcha.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

type SiteverifyBody = Record<string, unknown>;

function fakeFetch(body: SiteverifyBody, status = 200) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status }));
}

const passing = { success: true, action: 'login', hostname: 'beta.daemon-run.app' };

describe('turnstile verifier treats rejection, mismatches, network error, timeout and missing secret as failed', () => {
  it('passes when siteverify succeeds with the expected action, and sends secret, token and IP', async () => {
    const fetchMock = fakeFetch(passing);
    const verifier = turnstileVerifier({ secret: 'secret-1', fetchImpl: fetchMock });

    await expect(verifier.verify('token-1', 'login', '203.0.113.7')).resolves.toBe(true);

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(SITEVERIFY_URL);
    expect(init.method).toBe('POST');
    const form = new URLSearchParams(init.body as string);
    expect(form.get('secret')).toBe('secret-1');
    expect(form.get('response')).toBe('token-1');
    expect(form.get('remoteip')).toBe('203.0.113.7');
  });

  it.each([
    ['success false', { success: false, 'error-codes': ['invalid-input-response'] }],
    ['action mismatch', { ...passing, action: 'signup' }],
  ])('fails on %s', async (_label, body) => {
    const verifier = turnstileVerifier({ secret: 's', fetchImpl: fakeFetch(body) });
    await expect(verifier.verify('token', 'login')).resolves.toBe(false);
  });

  it('accepts results from Cloudflare testing keys, which carry no action and hostname example.com', async () => {
    // 2026-12-23 以測試 secret 實測 siteverify 的回應
    const testing = {
      success: true,
      'error-codes': [],
      hostname: 'example.com',
      metadata: { result_with_testing_key: true },
    };
    const verifier = turnstileVerifier({
      secret: '1x0000000000000000000000000000000AA',
      hostnames: ['beta.daemon-run.app'],
      fetchImpl: fakeFetch(testing),
    });
    await expect(verifier.verify('XXXX.DUMMY.TOKEN.XXXX', 'login')).resolves.toBe(true);
  });

  it('still rejects a failed result from a testing key', async () => {
    const verifier = turnstileVerifier({
      secret: '2x0000000000000000000000000000000AA',
      fetchImpl: fakeFetch({ success: false, metadata: { result_with_testing_key: true } }),
    });
    await expect(verifier.verify('token', 'login')).resolves.toBe(false);
  });

  it('checks hostname only when an allowlist is configured', async () => {
    const other = { ...passing, hostname: 'evil.example.com' };
    const strict = turnstileVerifier({
      secret: 's',
      hostnames: ['beta.daemon-run.app'],
      fetchImpl: fakeFetch(other),
    });
    await expect(strict.verify('token', 'login')).resolves.toBe(false);

    const allowed = turnstileVerifier({
      secret: 's',
      hostnames: ['beta.daemon-run.app'],
      fetchImpl: fakeFetch(passing),
    });
    await expect(allowed.verify('token', 'login')).resolves.toBe(true);

    const open = turnstileVerifier({ secret: 's', fetchImpl: fakeFetch(other) });
    await expect(open.verify('token', 'login')).resolves.toBe(true);
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['longer than 2048 characters', 'x'.repeat(2049)],
  ])('fails without calling siteverify when the token is %s', async (_label, token) => {
    const fetchMock = fakeFetch(passing);
    const verifier = turnstileVerifier({ secret: 's', fetchImpl: fetchMock });
    await expect(verifier.verify(token, 'login')).resolves.toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('accepts a token of exactly 2048 characters', async () => {
    const verifier = turnstileVerifier({ secret: 's', fetchImpl: fakeFetch(passing) });
    await expect(verifier.verify('x'.repeat(2048), 'login')).resolves.toBe(true);
  });

  it('fails and logs on a non-2xx response', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const verifier = turnstileVerifier({ secret: 's', fetchImpl: fakeFetch(passing, 500) });
    await expect(verifier.verify('token', 'login')).resolves.toBe(false);
    expect(log).toHaveBeenCalled();
  });

  it('fails and logs without the token or secret when the request throws', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const fetchMock = vi.fn(async () => {
      throw new TypeError('network down');
    });
    const verifier = turnstileVerifier({ secret: 'secret-xyz', fetchImpl: fetchMock });
    await expect(verifier.verify('token-abc', 'login')).resolves.toBe(false);
    const logged = JSON.stringify(log.mock.calls);
    expect(logged).not.toContain('token-abc');
    expect(logged).not.toContain('secret-xyz');
  });

  it('fails when siteverify does not answer within the timeout', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const fetchMock = vi.fn(
      (_url: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        }),
    );
    const verifier = turnstileVerifier({ secret: 's', fetchImpl: fetchMock, timeoutMs: 10 });
    await expect(verifier.verify('token', 'login')).resolves.toBe(false);
  });

  it('fails and logs when no secret is configured', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const fetchMock = fakeFetch(passing);
    const verifier = turnstileVerifier({ secret: undefined, fetchImpl: fetchMock });
    await expect(verifier.verify('token', 'login')).resolves.toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalled();
  });
});

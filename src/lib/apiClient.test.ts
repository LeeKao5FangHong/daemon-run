import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { apiClient } from './apiClient';
import { ApiError } from './apiError';

function mockFetch(response: Response) {
  const fetchMock = vi.fn(async () => response);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('apiClient', () => {
  it('apiClient sends the anti-forgery header and maps errors to ApiError', async () => {
    const fetchMock = mockFetch(
      new Response(JSON.stringify({ error: { code: 'conflict' } }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const request = apiClient.patch('/activities/abc', { body: { version: 1, changes: {} } });

    await expect(request).rejects.toMatchObject({ status: 409, code: 'conflict' });
    await expect(request).rejects.toBeInstanceOf(ApiError);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/v1/activities/abc');
    expect(init.credentials).toBe('same-origin');
    expect(init.headers).toMatchObject({
      'X-Requested-With': 'daemon-run',
      'Content-Type': 'application/json',
    });
    expect(init.body).toBe(JSON.stringify({ version: 1, changes: {} }));
  });

  it('builds the query string and validates the response with the schema', async () => {
    const fetchMock = mockFetch(
      new Response(JSON.stringify({ items: [], nextCursor: null }), { status: 200 }),
    );

    const result = await apiClient.get('/activities', {
      query: { type: 'run', includeHidden: undefined, limit: 20 },
      schema: z.object({ items: z.array(z.unknown()), nextCursor: z.string().nullable() }),
    });

    expect(result).toEqual({ items: [], nextCursor: null });
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toBe(
      '/api/v1/activities?type=run&limit=20',
    );
  });

  it('turns a response that does not match the schema into an unknown error', async () => {
    mockFetch(new Response(JSON.stringify({ unexpected: true }), { status: 200 }));

    await expect(
      apiClient.get('/me/profile', { schema: z.object({ id: z.string() }) }),
    ).rejects.toMatchObject({ code: 'unknown' });
  });

  it('maps a failed fetch to a network error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))),
    );

    await expect(apiClient.get('/auth/session')).rejects.toMatchObject({
      status: 0,
      code: 'network',
    });
  });

  it('calls the full API origin with credentials included when VITE_API_ORIGIN is set (App)', async () => {
    vi.stubEnv('VITE_API_ORIGIN', 'https://beta.daemon-run.app/');
    vi.resetModules();
    const { apiClient: appApiClient } = await import('./apiClient');
    const fetchMock = mockFetch(new Response(null, { status: 204 }));

    await appApiClient.post('/auth/logout');

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://beta.daemon-run.app/api/v1/auth/logout');
    expect(init.credentials).toBe('include');
  });

  it('returns undefined for 204 without reading a body', async () => {
    mockFetch(new Response(null, { status: 204 }));

    await expect(apiClient.post('/auth/logout')).resolves.toBeUndefined();
  });
});

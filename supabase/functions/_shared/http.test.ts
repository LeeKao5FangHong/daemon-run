import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { EndpointError } from './errors.ts';
import { errorResponse, handleRequest, type EndpointContext } from './http.ts';

// design.md「端點錯誤格式統一」的錯誤代碼表
const designTable: [code: string, status: number][] = [
  ['duration_too_short', 422],
  ['invalid_file_type', 422],
  ['invalid_gpx', 422],
  ['file_too_large', 413],
  ['possible_duplicate', 409],
  ['field_read_only', 422],
  ['conflict', 409],
  ['not_found', 404],
  ['invalid_password', 401],
  ['unauthorized', 401],
  ['invalid_request', 400],
];

/** 只實作 auth.getUser 的假 client：token 為 good 時回傳使用者 */
const fakeAdmin = {
  auth: {
    getUser: async (token: string) =>
      token === 'good'
        ? { data: { user: { id: 'user-1' } }, error: null }
        : { data: { user: null }, error: { message: 'invalid JWT', status: 401 } },
  },
} as unknown as EndpointContext['admin'];

function request(token?: string, init: RequestInit = {}) {
  return new Request('https://example.com/functions/v1/x', {
    method: 'POST',
    ...init,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

const runWithToken = (token?: string) =>
  handleRequest(request(token), { admin: fakeAdmin }, async () => ({ ok: true }));

describe('error responses', () => {
  it.each(designTable)(
    'error response uses the design error code table: %s',
    async (code, status) => {
      const response = errorResponse(new EndpointError(code as never));

      expect(response.status).toBe(status);
      await expect(response.json()).resolves.toEqual({ error: { code } });
    },
  );
});

describe('handleRequest', () => {
  it('returns unauthorized without a valid session', async () => {
    expect((await runWithToken()).status).toBe(401);
    const response = await runWithToken('bad');
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: { code: 'unauthorized' } });
  });

  it('passes the signed-in user to the handler and returns its JSON', async () => {
    const response = await handleRequest(
      request('good'),
      { admin: fakeAdmin },
      async ({ userId }) => ({
        userId,
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ userId: 'user-1' });
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });

  it('maps endpoint errors, invalid input and unexpected errors', async () => {
    const endpoint = await handleRequest(request('good'), { admin: fakeAdmin }, async () => {
      throw new EndpointError('conflict');
    });
    const invalid = await handleRequest(request('good'), { admin: fakeAdmin }, async () =>
      z.object({ a: z.string() }).parse({}),
    );
    const unexpected = await handleRequest(request('good'), { admin: fakeAdmin }, async () => {
      throw new Error('internal details');
    });

    expect([endpoint.status, invalid.status, unexpected.status]).toEqual([409, 400, 500]);
    await expect(invalid.json()).resolves.toEqual({ error: { code: 'invalid_request' } });
    await expect(unexpected.json()).resolves.toEqual({ error: { code: 'unknown' } });
  });

  it('answers the CORS preflight without checking the session', async () => {
    const response = await handleRequest(
      new Request('https://example.com/functions/v1/x', { method: 'OPTIONS' }),
      { admin: fakeAdmin },
      async () => ({}),
    );

    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Headers')).toContain('authorization');
  });
});

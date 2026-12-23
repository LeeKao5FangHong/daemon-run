// 不連網路的 api 測試：OpenAPI 文件、錯誤格式、跨站請求防護。
import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';

import { EndpointError, endpointErrorStatus } from '../_shared/errors.ts';
import { errorCodeSchema } from '../../../src/types/api/errors.ts';
import { createApp } from './app.ts';
import type { ApiDeps } from './deps.ts';

const offlineDeps: ApiDeps = {
  url: 'http://127.0.0.1:1',
  anonKey: 'anon',
  admin: createClient('http://127.0.0.1:1', 'service'),
  mail: {
    signUp: async () => undefined,
    resendSignup: async () => undefined,
    sendPasswordResetCode: async () => undefined,
  },
  email: { send: async () => undefined },
};

const app = createApp(offlineDeps);

describe('api app', () => {
  it('serves an OpenAPI 3.1 document generated from src/types/api', async () => {
    const response = await app.request('/api/v1/openapi.json');

    expect(response.status).toBe(200);
    const document = (await response.json()) as {
      openapi: string;
      components: { schemas: Record<string, { properties?: Record<string, unknown> }> };
    };
    expect(document.openapi).toMatch(/^3\.1\./);
    expect(document.components.schemas.ErrorResponse?.properties).toHaveProperty('error');
  });

  it('an unknown v1 path returns not_found in the standard error format', async () => {
    const response = await app.request('/api/v1/does-not-exist');

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: { code: 'not_found' } });
  });

  it('a request without a session is rejected', async () => {
    const response = await app.request('/api/v1/activities');

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: { code: 'unauthorized' } });
  });

  it('a cookie write without the anti-forgery header is rejected before anything runs', async () => {
    const response = await app.request('/api/v1/activities/manual', {
      method: 'POST',
      headers: { Cookie: 'dr_access=abc', 'Content-Type': 'application/json' },
      body: '{}',
    });

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ error: { code: 'csrf_rejected' } });
  });

  it('invalid request bodies return invalid_request', async () => {
    const response = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'X-Requested-With': 'daemon-run', 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'a@example.com' }),
    });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: { code: 'invalid_request' } });
  });
});

describe('error codes', () => {
  it('the shared error code list matches the server status table', () => {
    expect([...errorCodeSchema.options].toSorted()).toEqual(
      Object.keys(endpointErrorStatus).toSorted(),
    );
  });
});

describe('error body', () => {
  it('AC-SHOP-06 insufficient_coins carries the shortfall', async () => {
    const withRoute = createApp(offlineDeps);
    withRoute.get('/boom', () => {
      throw new EndpointError('insufficient_coins', { shortfall: 90 });
    });

    const response = await withRoute.request('/api/v1/boom');

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error: { code: 'insufficient_coins', shortfall: 90 },
    });
  });
});

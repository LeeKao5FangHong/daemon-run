// 測試工具 API（/test/*）只在 ENABLE_TEST_ENDPOINTS=true 時才存在
import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';

import { createApp } from './app.ts';
import { createDeps } from './deps.ts';

const fakeDeps = (testEndpoints?: boolean) => ({
  url: 'http://127.0.0.1:1',
  anonKey: 'anon',
  admin: createClient('http://127.0.0.1:1', 'service'),
  mail: {
    signUp: async () => undefined,
    resendSignup: async () => undefined,
    sendPasswordResetCode: async () => undefined,
  },
  email: { send: async () => undefined },
  captcha: { verify: async () => false },
  rateLimits: { read: 1, write: 1, heavy: 1 },
  testEndpoints,
});

async function pathsOf(testEndpoints?: boolean) {
  const response = await createApp(fakeDeps(testEndpoints)).request('/api/v1/openapi.json');
  return Object.keys(((await response.json()) as { paths: Record<string, unknown> }).paths);
}

describe('測試工具 API', () => {
  it('沒有開啟時不註冊，文件裡沒有、請求回 404', async () => {
    expect(await pathsOf()).not.toContain('/api/v1/test/badges');
    const response = await createApp(fakeDeps()).request('/api/v1/test/badges', {
      method: 'DELETE',
      headers: { 'X-Requested-With': 'daemon-run' },
    });
    expect(response.status).toBe(404);
  });

  it('開啟後才註冊，且仍要登入', async () => {
    expect(await pathsOf(true)).toContain('/api/v1/test/badges');
    const response = await createApp(fakeDeps(true)).request('/api/v1/test/badges', {
      method: 'DELETE',
      headers: { 'X-Requested-With': 'daemon-run' },
    });
    expect(response.status).toBe(401);
  });

  it('環境變數 ENABLE_TEST_ENDPOINTS 只有 "true" 才開啟', () => {
    const env = (value?: string) => ({
      get: (name: string) =>
        ({
          SUPABASE_URL: 'http://127.0.0.1:1',
          SUPABASE_ANON_KEY: 'anon',
          SUPABASE_SERVICE_ROLE_KEY: 'service',
          ENABLE_TEST_ENDPOINTS: value,
        })[name],
    });
    expect(createDeps(env('true')).testEndpoints).toBe(true);
    expect(createDeps(env('1')).testEndpoints).toBe(false);
    expect(createDeps(env()).testEndpoints).toBe(false);
  });
});

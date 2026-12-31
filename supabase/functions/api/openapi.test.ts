// 13.1：OpenAPI 文件涵蓋全部路由（spec api-gateway「The API documents itself with OpenAPI and Swagger UI」）
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';

import { createApp } from './app.ts';

// 21-supabase-schema 與 64-align-member-api design.md「Implementation Contract」的路由表；改路由時兩邊一起改
const designRoutes = [
  'post /auth/signup',
  'post /auth/signup/resend',
  'post /auth/email/verify',
  'post /auth/login',
  'post /auth/logout',
  'get /auth/session',
  'get /auth/google/start',
  'get /auth/google/callback',
  'post /auth/password/forgot',
  'post /auth/password/verify',
  'post /auth/password/reset',
  'put /me/password',
  'post /me/profile',
  'get /me/profile',
  'patch /me/profile',
  'post /me/consents',
  'post /me/deletion',
  'delete /me/deletion',
  'get /me/notification-prefs',
  'put /me/notification-prefs',
  'get /activities',
  'get /activities/deleted',
  'get /activities/max-distance',
  'post /activities/batch-delete',
  'post /activities/batch-restore',
  'get /activities/{id}',
  'post /activities/manual',
  'post /activities/gps',
  'post /activities/import-gpx',
  'patch /activities/{id}',
  'post /activities/{id}/{action}',
  'get /me/access-keys',
  'post /me/access-keys',
  'get /me/access-keys/{id}/logs',
  'delete /me/access-keys/{id}',
  'get /tags',
  'post /tags',
  'delete /tags/{id}',
  'get /trends/summary',
  'get /trends/weekly-kcal',
  'get /trends/personal-records',
  'get /notifications',
  'post /notifications/{id}/read',
  'post /notifications/read-all',
  'get /friends',
  'get /friends/blocked',
  'delete /friends/blocked/{id}',
  'get /friends/invite',
  'post /friends/invite',
  'delete /friends/invite',
  'post /friends/redeem',
  'get /friends/uid',
  'post /friends/uid/lookup',
  'post /friends/requests',
  'get /friends/requests',
  'post /friends/requests/{id}/accept',
  'delete /friends/requests/{id}',
  'get /friends/me/display',
  'put /friends/me/display',
  'get /friends/me/stats',
  'post /friends/me/nudges/take',
  'delete /friends/{id}',
  'post /friends/{id}/block',
  'put /friends/{id}/remark',
  'put /friends/{id}/favorite',
  'post /friends/{id}/nudge',
  'get /badges',
  'post /unsubscribe',
  'get /character/look',
  'put /character/look',
  'get /character/colors',
  'get /character/accessories',
  'get /wallet',
  'get /wallet/grants',
  'post /shop/purchases',
  'post /gem-orders',
  'get /gem-orders/{id}',
  'post /payments/ecpay/notify',
  'post /payments/ecpay/return',
  'post /shop/exchanges',
  'get /openapi.json',
];

interface Operation {
  summary?: string;
  description?: string;
  responses: Record<string, unknown>;
}

async function openApiDocument() {
  const app = createApp({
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
  });
  const response = await app.request('/api/v1/openapi.json');
  return (await response.json()) as {
    paths: Record<string, Record<string, Operation>>;
    components: unknown;
  };
}

describe('OpenAPI document', () => {
  it('the OpenAPI document no longer lists /me/email or /me/avatar', async () => {
    const document = await openApiDocument();
    expect(Object.keys(document.paths)).not.toContain('/api/v1/me/email');
    expect(Object.keys(document.paths)).not.toContain('/api/v1/me/avatar');
  });

  it('the document lists every route', async () => {
    const document = await openApiDocument();
    const documented = Object.entries(document.paths).flatMap(([route, operations]) =>
      Object.keys(operations).map((method) => `${method} ${route.replace(/^\/api\/v1/, '')}`),
    );

    // openapi.json 本身不列在文件裡
    expect(documented.toSorted()).toEqual(
      designRoutes.filter((route) => route !== 'get /openapi.json').toSorted(),
    );
    for (const operations of Object.values(document.paths)) {
      for (const operation of Object.values(operations)) {
        expect(operation.summary).toBeTruthy();
        expect(operation.description).toBeTruthy();
        // 每條路由都列出錯誤回應
        expect(Object.keys(operation.responses).some((status) => Number(status) >= 400)).toBe(true);
      }
    }
  });

  it('no response schema contains an effort field (FR-EFF-05)', async () => {
    const document = await openApiDocument();

    expect(JSON.stringify(document)).not.toMatch(/effort|"coef"/i);
  });

  it('Swagger UI is reachable without signing in', () => {
    // Swagger UI 是前端的靜態頁（Supabase 會把函式回應的 HTML 改成 text/plain），讀取同源的 openapi.json
    // 測試在專案根目錄執行（jsdom 環境的 import.meta.url 不是 file:）
    const page = readFileSync(path.resolve('public/api-docs/index.html'), 'utf8');

    expect(page).toContain("url: '/api/v1/openapi.json'");
    expect(page).toMatch(/integrity="sha384-[^"]+"/);
    expect(page).toContain("'X-Requested-With'");
  });
});

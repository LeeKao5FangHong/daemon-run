// 9.2：/api/v1 的登入檢查、Cookie 換新與跨站請求防護（spec api-gateway）
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { callApi, captcha, cookieHeader } from './helpers/api.ts';
import { insertProfile, insertRecord } from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
let user: TestUser;

beforeAll(async () => {
  user = await createTestUser();
  await insertProfile(user.id);
});

afterAll(async () => {
  await user?.cleanup();
});

const csrf = { 'X-Requested-With': 'daemon-run' };

/** 以帳密經由 API 登入，回傳瀏覽器會帶的 Cookie */
async function logInCookies(): Promise<Record<string, string>> {
  const response = await callApi('POST /auth/login', {
    body: { email: user.email, password: user.password, ...captcha },
    headers: csrf,
  });
  expect(response.status).toBe(200);
  return Object.fromEntries(
    cookieHeader(response.headers)
      .split('; ')
      .map((pair) => pair.split('=') as [string, string]),
  );
}

/** 已過期的 JWT（exp 在 1970 年）；簽章不重要，Supabase Auth 會拒絕 */
function encode(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function expiredAccessToken(): string {
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: user.id, exp: 1 })}.signature`;
}

describe('api gateway', () => {
  it('a request without a session is rejected', async () => {
    const response = await callApi('GET /activities');

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: { code: 'unauthorized' } });
  });

  it('login sets HttpOnly, Secure cookies that frontend JavaScript cannot read', async () => {
    const response = await callApi('POST /auth/login', {
      body: { email: user.email, password: user.password, ...captcha },
      headers: csrf,
    });

    const cookies = response.headers.getSetCookie();
    // 登入的兩個 Cookie，加上新裝置通知用來辨識瀏覽器的 dr_device（#40）
    expect(cookies.map((cookie) => cookie.split('=')[0]).toSorted()).toEqual([
      'dr_access',
      'dr_device',
      'dr_refresh',
    ]);
    for (const cookie of cookies) {
      expect(cookie).toMatch(/HttpOnly/);
      expect(cookie).toMatch(/Secure/);
      expect(cookie).toMatch(/SameSite=Lax/);
      expect(cookie).toMatch(/Path=\/api/);
    }
    expect(JSON.stringify(response.body)).not.toMatch(/token/i);
  });

  it('an expired access cookie is renewed from the refresh cookie', async () => {
    const { dr_refresh } = await logInCookies();

    const response = await callApi('GET /activities', {
      headers: { Cookie: `dr_access=${expiredAccessToken()}; dr_refresh=${dr_refresh}` },
    });

    expect(response.status).toBe(200);
    const renewed = cookieHeader(response.headers);
    expect(renewed).toMatch(/dr_access=[^;]+/);
    expect(renewed).toMatch(/dr_refresh=[^;]+/);
    expect(renewed).not.toContain(dr_refresh);
    // 換新後的 Cookie 可以直接使用
    const next = await callApi('GET /auth/session', { headers: { Cookie: renewed } });
    expect(next.status).toBe(200);
  });

  // design.md Risks：同一個 refresh cookie 同時被兩個請求換新
  it('two concurrent requests can renew the same refresh cookie', async () => {
    const { dr_refresh } = await logInCookies();
    const cookie = `dr_access=${expiredAccessToken()}; dr_refresh=${dr_refresh}`;

    const [first, second] = await Promise.all([
      callApi('GET /activities', { headers: { Cookie: cookie } }),
      callApi('GET /activities', { headers: { Cookie: cookie } }),
    ]);

    expect([first.status, second.status]).toEqual([200, 200]);
    // 瀏覽器最後保留的是後到的回應；兩組 Cookie 之後都要能用
    for (const response of [first, second]) {
      const next = await callApi('GET /auth/session', {
        headers: { Cookie: cookieHeader(response.headers) },
      });
      expect(next.status).toBe(200);
    }
  });

  it('a cookie write without the header changes nothing', async () => {
    const id = await insertRecord(user.id, { localDate: '2026-11-03' });
    const { data } = await admin.from('activities').select('version').eq('id', id).single();
    const { dr_access, dr_refresh } = await logInCookies();

    const response = await callApi(`POST /activities/${id}/hide`, {
      body: { version: data!.version },
      headers: { Cookie: `dr_access=${dr_access}; dr_refresh=${dr_refresh}` },
    });

    expect(response.status).toBe(403);
    expect(response.body).toEqual({ error: { code: 'csrf_rejected' } });
    const { data: after } = await admin.from('activities').select('hidden').eq('id', id).single();
    expect(after?.hidden).toBe(false);
  });

  it('an unknown v1 path returns not_found in the standard error format', async () => {
    const response = await callApi('GET /does-not-exist', { user });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: { code: 'not_found' } });
  });
});

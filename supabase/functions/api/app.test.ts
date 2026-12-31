// 不連網路的 api 測試：OpenAPI 文件、錯誤格式、跨站請求防護。
import { createClient } from '@supabase/supabase-js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { computeCheckMacValue, type EcpayConfig } from '../_shared/ecpay.ts';
import { EndpointError, endpointErrorStatus } from '../_shared/errors.ts';
import { errorCodeSchema } from '../../../src/types/api/errors.ts';
import { createApp } from './app.ts';
import { createJobs, type ApiDeps } from './deps.ts';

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
  captcha: { verify: async () => false },
  rateLimits: { read: 1, write: 1, heavy: 1 },
};

const app = createApp(offlineDeps);

afterEach(() => vi.restoreAllMocks());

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

  it('logs which field failed validation without logging what the user sent', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'X-Requested-With': 'daemon-run', 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'a@example.com' }),
    });

    expect(warn).toHaveBeenCalledTimes(1);
    const line = JSON.stringify(warn.mock.calls[0]);
    expect(line).toContain('POST /api/v1/auth/login');
    expect(line).toContain('password');
    expect(line).not.toContain('a@example.com');
  });
});

function jobsApp() {
  const calls: string[] = [];
  const created = createApp({
    ...offlineDeps,
    jobs: {
      secret: 'jobs-secret',
      dispatchEmails: async () => {
        calls.push('dispatch');
        return { sent: 2, failed: 0 };
      },
      runWeeklySummaries: async () => {
        calls.push('weekly');
        return { created: 1, emailLimited: 0 };
      },
      runWorkoutReminders: async () => {
        calls.push('workout');
        return { created: 0 };
      },
      runAccessKeyExpiryReminders: async () => {
        calls.push('access-key-expiry');
        return { created: 1 };
      },
    },
  });
  return { app: created, calls };
}

describe('internal jobs', () => {
  it.each(['dispatch-emails', 'weekly-summaries', 'workout-reminders', 'access-key-expiry'])(
    '%s without the right jobs secret is rejected and runs nothing',
    async (job) => {
      const { app: jobs, calls } = jobsApp();

      const missing = await jobs.request(`/api/v1/internal/jobs/${job}`, { method: 'POST' });
      const wrong = await jobs.request(`/api/v1/internal/jobs/${job}`, {
        method: 'POST',
        headers: { Authorization: 'Bearer nope' },
      });

      // 沒帶 Authorization 的 POST 先被跨站請求防護擋下
      expect(missing.status).toBe(403);
      expect(wrong.status).toBe(401);
      await expect(wrong.json()).resolves.toEqual({ error: { code: 'unauthorized' } });
      expect(calls).toEqual([]);
    },
  );

  it('with the jobs secret each route runs its job and returns the result', async () => {
    const { app: jobs, calls } = jobsApp();
    const headers = { Authorization: 'Bearer jobs-secret' };

    const dispatch = await jobs.request('/api/v1/internal/jobs/dispatch-emails', {
      method: 'POST',
      headers,
    });
    const weekly = await jobs.request('/api/v1/internal/jobs/weekly-summaries', {
      method: 'POST',
      headers,
    });

    const expiry = await jobs.request('/api/v1/internal/jobs/access-key-expiry', {
      method: 'POST',
      headers,
    });

    expect(await dispatch.json()).toEqual({ sent: 2, failed: 0 });
    expect(await weekly.json()).toEqual({ created: 1, emailLimited: 0 });
    expect(await expiry.json()).toEqual({ created: 1 });
    expect(calls).toEqual(['dispatch', 'weekly', 'access-key-expiry']);
  });

  it('without email settings the dispatch job sends nothing while weekly summaries still run', async () => {
    const { calls } = jobsApp();
    const jobs = createApp({
      ...offlineDeps,
      jobs: {
        secret: 'jobs-secret',
        runWeeklySummaries: async () => {
          calls.push('weekly');
          return { created: 1, emailLimited: 0 };
        },
        runWorkoutReminders: async () => ({ created: 0 }),
        runAccessKeyExpiryReminders: async () => ({ created: 0 }),
      },
    });
    const headers = { Authorization: 'Bearer jobs-secret' };

    const dispatch = await jobs.request('/api/v1/internal/jobs/dispatch-emails', {
      method: 'POST',
      headers,
    });
    const weekly = await jobs.request('/api/v1/internal/jobs/weekly-summaries', {
      method: 'POST',
      headers,
    });

    expect(await dispatch.json()).toEqual({ sent: 0, failed: 0, disabled: true });
    expect(await weekly.json()).toEqual({ created: 1, emailLimited: 0 });
    expect(calls).toEqual(['weekly']);
  });

  it('createJobs turns on the email queue only with RESEND_API_KEY and APP_URL', () => {
    const envOf = (values: Record<string, string>) => ({ get: (name: string) => values[name] });
    const parts = { admin: offlineDeps.admin, email: offlineDeps.email };

    const noSecret = createJobs(envOf({ RESEND_API_KEY: 're_x' }), {
      ...parts,
      appUrl: 'https://daemon-run.app',
    });
    const noEmail = createJobs(envOf({ JOBS_SECRET: 's' }), { ...parts, appUrl: undefined });
    const full = createJobs(envOf({ JOBS_SECRET: 's', RESEND_API_KEY: 're_x' }), {
      ...parts,
      appUrl: 'https://daemon-run.app',
    });

    expect(noSecret).toBeUndefined();
    expect(noEmail?.dispatchEmails).toBeUndefined();
    expect(noEmail?.runWeeklySummaries).toBeTypeOf('function');
    expect(noEmail?.runAccessKeyExpiryReminders).toBeTypeOf('function');
    expect(full?.dispatchEmails).toBeTypeOf('function');
  });

  it('without jobs configured the routes stay closed', async () => {
    const response = await app.request('/api/v1/internal/jobs/dispatch-emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer anything' },
    });

    expect(response.status).toBe(401);
  });

  it('internal routes are not in the OpenAPI document', async () => {
    const document = (await (await app.request('/api/v1/openapi.json')).json()) as {
      paths: Record<string, unknown>;
    };

    expect(Object.keys(document.paths).some((route) => route.includes('/internal'))).toBe(false);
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

// #216 綠界的付款完成返回（design.md「返回商店的網址與結果區分」）：只轉址、不碰資料庫，可以離線測
describe('ECPay payment return', () => {
  const ecpay: EcpayConfig = {
    merchantId: '3002607',
    hashKey: 'pwFHCqoQZGmho4w6',
    hashIV: 'EkRm7iFT261dpevs',
    env: 'stage',
    paymentUrl: 'https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5',
  };
  const paymentApp = createApp({ ...offlineDeps, ecpay, appUrl: 'https://app.example.com' });
  const orderId = '11111111-2222-3333-4444-555555555555';

  async function postReturn(fields: Record<string, string>, target = paymentApp) {
    return target.request('/api/v1/payments/ecpay/return', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(fields).toString(),
    });
  }

  async function signed(fields: Record<string, string>) {
    return {
      ...fields,
      CheckMacValue: await computeCheckMacValue(fields, ecpay.hashKey, ecpay.hashIV),
    };
  }

  const resultFields = {
    MerchantID: '3002607',
    MerchantTradeNo: 'DR261225060000ABC123',
    RtnCode: '1',
    RtnMsg: 'Succeeded',
    TradeNo: '2612251400000001',
    TradeAmt: '30',
    CustomField1: orderId,
  };

  it('redirects a verified return to the gem tab with the order (no anti-forgery header needed)', async () => {
    const response = await postReturn(await signed(resultFields));

    expect(response.status).toBe(303);
    expect(response.headers.get('Location')).toBe(
      `https://app.example.com/shop?tab=gem&order=${orderId}&result=done`,
    );
  });

  it('redirects to the gem tab without the order when the check value is wrong', async () => {
    const response = await postReturn({ ...resultFields, CheckMacValue: 'WRONG' });

    expect(response.status).toBe(303);
    expect(response.headers.get('Location')).toBe('https://app.example.com/shop?tab=gem');
  });

  it('redirects without the order when CustomField1 is not an order id', async () => {
    const response = await postReturn(await signed({ ...resultFields, CustomField1: 'x' }));

    expect(response.headers.get('Location')).toBe('https://app.example.com/shop?tab=gem');
  });

  it('the notification endpoint also skips the anti-forgery header and rejects a wrong check value', async () => {
    const response = await paymentApp.request('/api/v1/payments/ecpay/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ ...resultFields, CheckMacValue: 'WRONG' }).toString(),
    });

    expect(response.status).toBe(400);
    expect(await response.text()).toBe('0|CheckMacValue Error');
  });

  it('other writes still need the anti-forgery header', async () => {
    const response = await paymentApp.request('/api/v1/gem-orders', {
      method: 'POST',
      headers: { Cookie: 'dr_access=abc', 'Content-Type': 'application/json' },
      body: JSON.stringify({ gems: 30 }),
    });

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ error: { code: 'csrf_rejected' } });
  });
});

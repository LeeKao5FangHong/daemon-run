// POST /api/v1/unsubscribe（AC-NOTI-06、NFR-NOTI-04）：免登入，用信中的一次性 token 關閉每週摘要信。
// 不連網路：退訂的資料庫函式換成假實作；函式本身在 supabase/tests/notificationEmailQueue.test.ts。
import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import { logOnlySender } from '../../_shared/email/sender.ts';
import { sha256Hex } from '../../_shared/emailDispatch.ts';
import { createApp } from '../app.ts';
import type { ApiDeps } from '../deps.ts';

function appWith(result: string | null) {
  const rpc = vi.fn(async () => ({ data: result, error: null }));
  const deps = {
    url: 'http://127.0.0.1:1',
    anonKey: 'anon',
    admin: { rpc } as unknown as SupabaseClient,
    mail: {
      signUp: async () => undefined,
      resendSignup: async () => undefined,
      sendPasswordResetCode: async () => undefined,
    },
    email: logOnlySender,
    captcha: { verify: async () => false },
    rateLimits: { read: 1, write: 1, heavy: 1 },
  } satisfies ApiDeps;
  return { app: createApp(deps), rpc };
}

function unsubscribe(app: ReturnType<typeof createApp>, body: unknown) {
  return app.request('/api/v1/unsubscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'daemon-run' },
    body: JSON.stringify(body),
  });
}

describe('POST /unsubscribe', () => {
  it('AC-NOTI-06 a valid token unsubscribes without signing in and returns the masked email', async () => {
    const { app, rpc } = appWith('someone@example.com');

    const response = await unsubscribe(app, { token: 'abc-token' });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ email: 'so***@example.com' });
    // 資料庫只收到雜湊值，不收到 token 本身
    expect(rpc).toHaveBeenCalledWith('unsubscribe_weekly_summary', {
      p_token_hash: await sha256Hex('abc-token'),
    });
  });

  it('AC-NOTI-06 an unknown, used or expired token returns unsubscribe_link_invalid', async () => {
    const { app } = appWith(null);

    const response = await unsubscribe(app, { token: 'used-token' });

    expect(response.status).toBe(410);
    expect(await response.json()).toEqual({ error: { code: 'unsubscribe_link_invalid' } });
  });

  it('a request without a token is invalid', async () => {
    const { app, rpc } = appWith('someone@example.com');

    const response = await unsubscribe(app, {});

    expect(response.status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });
});

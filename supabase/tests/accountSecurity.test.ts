// 帳號安全通知與新裝置判斷（#40；notification.md「帳號安全通知」、FR-NOTI-10、FR-AUTH-10、FR-ACC-02，
// spec account-security-notification）。通知信由 createTestDeps 記錄，不寄出。
import { randomUUID } from 'node:crypto';

import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import { emailHash } from '../functions/api/services/auth.ts';
import { callApi, captcha, cookieHeader, sentEmails, sentMail } from './helpers/api.ts';
import { insertProfile } from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
const csrf = { 'X-Requested-With': 'daemon-run' };
const CHROME_WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const signedUpEmails: string[] = [];
let user: TestUser;

beforeEach(async () => {
  user = await createTestUser();
  await insertProfile(user.id);
  sentEmails.clear();
  sentMail.clear();
});

afterEach(async () => {
  await admin.rpc('clear_login_failures', { p_email_hash: await emailHash(user.email) });
  await admin
    .from('password_reset_codes')
    .delete()
    .eq('email_hash', await emailHash(user.email));
  await user?.cleanup();
});

afterAll(async () => {
  for (const email of signedUpEmails) {
    const { data } = await admin.rpc('auth_email_status', { p_email: email });
    const id = (data as { user_id: string | null }[] | null)?.[0]?.user_id;
    if (id) await admin.auth.admin.deleteUser(id);
  }
});

/** 用密碼登入；deviceCookie 是這個瀏覽器之前拿到的裝置識別（沒有代表新的瀏覽器） */
async function logIn(email: string, password: string, deviceCookie?: string) {
  return callApi('POST /auth/login', {
    body: { email, password, ...captcha },
    headers: {
      ...csrf,
      'User-Agent': CHROME_WINDOWS,
      ...(deviceCookie ? { Cookie: deviceCookie } : {}),
    },
  });
}

function deviceCookieOf(headers: Headers): string {
  const pair = headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .find((cookie) => cookie.startsWith('dr_device='));
  if (!pair) throw new Error('no device cookie');
  return pair;
}

async function securityNotifications(userId: string) {
  const { data, error } = await admin
    .from('notifications')
    .select('title, body, channels, link')
    .eq('user_id', userId)
    .eq('type', 'account_security');
  if (error) throw error;
  return data;
}

describe('new device sign-in', () => {
  it('AC-NOTI-09 signing in on a new browser sends a new device notice', async () => {
    // 手機：帳號第一次登記裝置，不發通知
    const phone = await logIn(user.email, user.password);
    expect(phone.status).toBe(200);
    expect(sentEmails.to(user.email, 'account_security.new_device')).toHaveLength(0);

    // 電腦的瀏覽器：沒有裝置識別
    const computer = await logIn(user.email, user.password);

    expect(computer.status).toBe(200);
    const [mail] = sentEmails.to(user.email, 'account_security.new_device');
    expect(mail?.subject).toBe('你的 daemon run 帳號在新裝置登入');
    expect(mail?.text).toContain('Windows・Chrome');
    expect(mail?.text).toMatch(/\d{4}\/\d{2}\/\d{2}（.）\d{2}:\d{2}/);
    expect(await securityNotifications(user.id)).toEqual([
      expect.objectContaining({ title: '新裝置登入', channels: ['in_app', 'email'] }),
    ]);
  });

  it('AC-NOTI-10 signing in again on a known browser sends nothing', async () => {
    const first = await logIn(user.email, user.password);
    const device = deviceCookieOf(first.headers);
    await callApi('POST /auth/logout', {
      headers: { Cookie: cookieHeader(first.headers), ...csrf },
    });

    const again = await logIn(user.email, user.password, device);

    expect(again.status).toBe(200);
    expect(sentEmails.to(user.email, 'account_security.new_device')).toHaveLength(0);
    expect(await securityNotifications(user.id)).toEqual([]);
  });

  it('AC-NOTI-11 the first sign-in after verifying the email sends nothing', async () => {
    const email = `test-${randomUUID()}@example.com`;
    signedUpEmails.push(email);
    const signup = await callApi('POST /auth/signup', {
      body: { nickname: '新朋友', email, password: 'correct-pass1', ...captcha },
      headers: csrf,
    });
    expect(signup.status).toBe(202);

    const verified = await callApi('POST /auth/email/verify', {
      body: { tokenHash: sentMail.lastVerification(email) },
      headers: csrf,
    });

    expect(verified.status).toBe(200);
    expect(sentEmails.to(email, 'account_security.new_device')).toHaveLength(0);
    // 同一個瀏覽器之後用密碼登入也不算新裝置
    const again = await logIn(email, 'correct-pass1', deviceCookieOf(verified.headers));
    expect(again.status).toBe(200);
    expect(sentEmails.to(email, 'account_security.new_device')).toHaveLength(0);
  });
});

describe('password and deletion notices', () => {
  it('AC-NOTI-12 changing the password sends a password changed notice', async () => {
    const response = await callApi('PUT /me/password', {
      user,
      body: { currentPassword: user.password, newPassword: 'changed-pass1' },
    });

    expect(response.status).toBe(204);
    expect(sentEmails.to(user.email, 'account_security.password_changed')).toHaveLength(1);
    expect(await securityNotifications(user.id)).toEqual([
      expect.objectContaining({ title: '密碼已變更', channels: ['in_app', 'email'] }),
    ]);
  });

  it('resetting the password sends a password changed notice (FR-AUTH-10)', async () => {
    await callApi('POST /auth/password/forgot', {
      body: { email: user.email, ...captcha },
      headers: csrf,
    });
    const verified = await callApi('POST /auth/password/verify', {
      body: { email: user.email, code: sentMail.lastResetCode(user.email) },
      headers: csrf,
    });

    const response = await callApi('POST /auth/password/reset', {
      body: { password: 'brand-new-pass1' },
      headers: { Cookie: cookieHeader(verified.headers), ...csrf },
    });

    expect(response.status).toBe(204);
    expect(sentEmails.to(user.email, 'account_security.password_changed')).toHaveLength(1);
    expect(await securityNotifications(user.id)).toHaveLength(1);
  });

  it('AC-ACC-03 requesting deletion sends a notice with the deletion date', async () => {
    const response = await callApi<{ deletionScheduledAt: number }>('POST /me/deletion', {
      user,
      body: { password: user.password },
    });

    expect(response.status).toBe(200);
    const [mail] = sentEmails.to(user.email, 'account_security.deletion_requested');
    expect(mail?.subject).toMatch(/^你的 daemon run 帳號將於 \d{4}\/\d{1,2}\/\d{1,2} 刪除$/);
    expect(await securityNotifications(user.id)).toEqual([
      expect.objectContaining({ link: '/profile', channels: ['in_app', 'email'] }),
    ]);
  });
});

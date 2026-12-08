// 12.1–12.3：註冊、登入、登出、忘記與重設密碼、修改密碼與 Email（spec auth-api）
import { randomUUID } from 'node:crypto';

import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import { emailHash } from '../functions/api/services/auth.ts';
import { callApi, cookieHeader, sentMail } from './helpers/api.ts';
import { insertProfile } from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
const csrf = { 'X-Requested-With': 'daemon-run' };
/** 經由註冊端點建立的帳號，測試結束時刪除 */
const signedUpIds: string[] = [];
let user: TestUser;

beforeEach(async () => {
  user = await createTestUser();
  await insertProfile(user.id);
  sentMail.clear();
});

afterEach(async () => {
  await admin.rpc('clear_login_failures', { p_email_hash: await emailHash(user.email) });
  await user?.cleanup();
});

afterAll(async () => {
  for (const id of signedUpIds) await admin.auth.admin.deleteUser(id);
});

function newEmail(): string {
  return `test-${randomUUID()}@example.com`;
}

async function logIn(email: string, password: string) {
  return callApi<{ id: string }>('POST /auth/login', { body: { email, password }, headers: csrf });
}

async function signUp(body: Record<string, unknown>) {
  const response = await callApi<{ id: string }>('POST /auth/signup', { body, headers: csrf });
  if (response.status === 201) signedUpIds.push(response.body.id);
  return response;
}

const signupBody = () => ({
  email: newEmail(),
  password: 'correct-pass',
  nickname: '新朋友',
  weightKg: 62,
  timezone: 'Asia/Taipei',
});

describe('sign-up', () => {
  it('AC-AUTH-05 completing sign-up creates the account and signs in', async () => {
    const body = signupBody();

    const response = await signUp(body);

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ email: body.email });
    const session = await callApi<{ id: string }>('GET /auth/session', {
      headers: { Cookie: cookieHeader(response.headers) },
    });
    expect(session).toMatchObject({ status: 200, body: { id: response.body.id } });
    const { data } = await admin
      .from('profiles')
      .select('nickname, weight_kg, timezone')
      .eq('id', response.body.id)
      .single();
    expect(data).toEqual({ nickname: '新朋友', weight_kg: 62, timezone: 'Asia/Taipei' });
  });

  it('AC-AUTH-03 an email that is already registered is reported', async () => {
    const response = await signUp({ ...signupBody(), email: user.email });

    expect(response).toMatchObject({ status: 409, body: { error: { code: 'email_taken' } } });
    const { count } = await admin
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('id', user.id);
    expect(count).toBe(1);
  });

  it('AC-AUTH-04 a weight outside 20–300 kg is rejected', async () => {
    const { weightKg: _omitted, ...withoutWeight } = signupBody();
    for (const body of [withoutWeight, { ...signupBody(), weightKg: 500 }]) {
      const response = await signUp(body);
      expect(response).toMatchObject({ status: 400, body: { error: { code: 'invalid_request' } } });
    }
  });
});

describe('sign-in', () => {
  it('AC-AUTH-07 the session survives closing the browser for up to 29 days', async () => {
    const response = await logIn(user.email, user.password);

    expect(response.status).toBe(200);
    const cookies = response.headers.getSetCookie();
    for (const cookie of cookies) {
      expect(cookie).toMatch(/HttpOnly/);
      expect(cookie).toMatch(/Secure/);
      expect(cookie).toMatch(/Max-Age=2592000/);
    }
    const session = await callApi('GET /auth/session', {
      headers: { Cookie: cookieHeader(response.headers) },
    });
    expect(session.status).toBe(200);
  });

  it('AC-AUTH-08 a wrong password and an unknown email get the same error', async () => {
    const wrongPassword = await logIn(user.email, 'wrong-pass');
    const unknownEmail = await logIn(newEmail(), 'wrong-pass');

    expect(wrongPassword).toMatchObject({
      status: 401,
      body: { error: { code: 'invalid_credentials' } },
    });
    expect(unknownEmail.status).toBe(wrongPassword.status);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });

  it('AC-AUTH-09 the fifth consecutive failure locks the account for 15 minutes', async () => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      expect((await logIn(user.email, 'wrong-pass')).status).toBe(401);
    }
    expect((await logIn(user.email, 'wrong-pass')).status).toBe(401);

    const correct = await logIn(user.email, user.password);

    expect(correct).toMatchObject({ status: 429, body: { error: { code: 'account_locked' } } });
    expect(correct.headers.getSetCookie()).toEqual([]);
  });

  it('a successful sign-in resets the failure count', async () => {
    for (let attempt = 0; attempt < 4; attempt += 1) await logIn(user.email, 'wrong-pass');
    expect((await logIn(user.email, user.password)).status).toBe(200);

    expect((await logIn(user.email, 'wrong-pass')).status).toBe(401);
    expect((await logIn(user.email, user.password)).status).toBe(200);
  });
});

describe('sign-out', () => {
  it('AC-AUTH-10 after sign-out no record can be read', async () => {
    const login = await logIn(user.email, user.password);
    const cookie = cookieHeader(login.headers);

    const logout = await callApi('POST /auth/logout', { headers: { Cookie: cookie, ...csrf } });
    const after = await callApi('GET /activities', { headers: { Cookie: cookie } });

    expect(logout.status).toBe(204);
    expect(logout.headers.getSetCookie().join(';')).toMatch(/dr_access=;/);
    expect(after).toMatchObject({ status: 401, body: { error: { code: 'unauthorized' } } });
  });
});

async function recoveryToken(email: string): Promise<string> {
  const { data, error } = await admin.auth.admin.generateLink({ type: 'recovery', email });
  if (error) throw error;
  return data.properties.hashed_token;
}

describe('password reset', () => {
  it('AC-AUTH-11 forgot password answers the same for registered and unknown emails', async () => {
    const registered = await callApi('POST /auth/password/forgot', {
      body: { email: user.email },
      headers: csrf,
    });
    const unknown = await callApi('POST /auth/password/forgot', {
      body: { email: newEmail() },
      headers: csrf,
    });

    expect(registered.status).toBe(204);
    expect(unknown.status).toBe(204);
    expect(unknown.body).toEqual(registered.body);
    // 兩者都轉交給 Supabase Auth，由它只寄給已註冊的 Email；API 不先查帳號是否存在
    expect(sentMail.passwordResets).toContain(user.email);
    expect(sentMail.passwordResets).toHaveLength(2);
  });

  it('AC-AUTH-12 an expired or used reset link is rejected', async () => {
    const token = await recoveryToken(user.email);
    const reset = (password: string) =>
      callApi('POST /auth/password/reset', { body: { tokenHash: token, password }, headers: csrf });

    expect((await reset('new-pass-1')).status).toBe(204);
    const again = await reset('new-pass-2');

    expect(again).toMatchObject({ status: 410, body: { error: { code: 'reset_link_invalid' } } });
    expect((await logIn(user.email, 'new-pass-1')).status).toBe(200);
  });

  it('AC-AUTH-13 the new password replaces the old one', async () => {
    const token = await recoveryToken(user.email);

    const response = await callApi('POST /auth/password/reset', {
      body: { tokenHash: token, password: 'brand-new-pass' },
      headers: csrf,
    });

    expect(response.status).toBe(204);
    expect((await logIn(user.email, user.password)).body).toEqual({
      error: { code: 'invalid_credentials' },
    });
    expect((await logIn(user.email, 'brand-new-pass')).status).toBe(200);
  });
});

describe('changing the email or password', () => {
  it('AC-ACC-01 a wrong current password leaves the password unchanged', async () => {
    const response = await callApi('PUT /me/password', {
      user,
      body: { currentPassword: 'wrong-pass', newPassword: 'another-pass' },
    });

    expect(response).toMatchObject({ status: 401, body: { error: { code: 'invalid_password' } } });
    expect((await logIn(user.email, user.password)).status).toBe(200);
  });

  it('AC-ACC-02 the new email takes effect only after confirmation', async () => {
    const target = newEmail();

    const response = await callApi('PUT /me/email', {
      user,
      body: { password: user.password, newEmail: target },
    });

    expect(response.status).toBe(202);
    expect(sentMail.emailChanges).toEqual([expect.objectContaining({ newEmail: target })]);
    expect((await logIn(user.email, user.password)).status).toBe(200);
  });

  it('AC-ACC-03 changing the password signs out the other session', async () => {
    const first = cookieHeader((await logIn(user.email, user.password)).headers);
    const second = cookieHeader((await logIn(user.email, user.password)).headers);

    const change = await callApi('PUT /me/password', {
      body: { currentPassword: user.password, newPassword: 'changed-pass' },
      headers: { Cookie: first, ...csrf },
    });
    const other = await callApi('GET /activities', { headers: { Cookie: second } });
    // 目前裝置用改密碼回應換發的 Cookie 繼續使用
    const self = await callApi('GET /activities', {
      headers: { Cookie: cookieHeader(change.headers) },
    });

    expect(change.status).toBe(204);
    expect(other).toMatchObject({ status: 401, body: { error: { code: 'unauthorized' } } });
    expect(self.status).toBe(200);
  });
});

// 註冊兩段、信箱驗證、建立角色、登入、登出、忘記密碼、修改密碼（spec auth-api，64-align-member-api）
import { randomUUID } from 'node:crypto';

import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import { emailHash } from '../functions/api/services/auth.ts';
import { createApp } from '../functions/api/app.ts';
import { EndpointError } from '../functions/_shared/errors.ts';
import { callApi, captcha, cookieHeader, createTestDeps, sentMail } from './helpers/api.ts';
import { insertProfile } from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
const csrf = { 'X-Requested-With': 'daemon-run' };
/** 經由註冊端點建立帳號的信箱，測試結束時刪除 */
const signedUpEmails: string[] = [];
let user: TestUser;

beforeEach(async () => {
  user = await createTestUser();
  await insertProfile(user.id);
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
    const id = await accountId(email);
    if (id) await admin.auth.admin.deleteUser(id);
    await admin
      .from('password_reset_codes')
      .delete()
      .eq('email_hash', await emailHash(email));
  }
});

function newEmail(): string {
  return `test-${randomUUID()}@example.com`;
}

async function accountId(email: string): Promise<string | null> {
  const { data, error } = await admin.rpc('auth_email_status', { p_email: email });
  if (error) throw error;
  return (data as { user_id: string | null }[])[0].user_id;
}

async function logIn(email: string, password: string) {
  return callApi<{ id: string }>('POST /auth/login', {
    body: { email, password, ...captcha },
    headers: csrf,
  });
}

async function signUp(body: Record<string, unknown>) {
  if (typeof body.email === 'string') signedUpEmails.push(body.email);
  return callApi<{ email: string }>('POST /auth/signup', {
    body: { ...captcha, ...body },
    headers: csrf,
  });
}

const signupBody = () => ({ nickname: '新朋友', email: newEmail(), password: 'correct-pass1' });

/** 走完註冊第一步與信箱驗證，回傳已登入的 Cookie */
async function signUpAndVerify() {
  const body = signupBody();
  expect((await signUp(body)).status).toBe(202);
  const verified = await callApi('POST /auth/email/verify', {
    body: { tokenHash: sentMail.lastVerification(body.email) },
    headers: csrf,
  });
  expect(verified.status).toBe(200);
  return { ...body, cookie: cookieHeader(verified.headers) };
}

const characterBody = () => ({
  gender: 'female',
  heightCm: 170,
  weightKg: 60,
  timezone: 'Asia/Taipei',
});

describe('test mail helper', () => {
  it('test mail helper records the verification token and reset code without sending mail', async () => {
    const body = signupBody();
    await signUp(body);
    await callApi('POST /auth/password/forgot', {
      body: { email: user.email, ...captcha },
      headers: csrf,
    });

    expect(sentMail.lastVerification(body.email)).toMatch(/\w{20,}/);
    expect(sentMail.lastResetCode(user.email)).toMatch(/^\d{6}$/);
  });
});

describe('sign-up step one', () => {
  it('AC-AUTH-03 an email that is already registered is reported at step one', async () => {
    const response = await signUp({ ...signupBody(), email: user.email });

    expect(response).toMatchObject({ status: 409, body: { error: { code: 'email_taken' } } });
    expect(sentMail.verifications).toEqual([]);
    expect((await logIn(user.email, user.password)).status).toBe(200);
  });

  it.each([
    ['7 碼', 'abc1234'],
    ['只有英文', 'abcdefgh'],
    ['只有數字', '12345678'],
  ])('AC-AUTH-02 a weak password is rejected：%s', async (_, password) => {
    const body = { ...signupBody(), password };

    const response = await signUp(body);

    expect(response).toMatchObject({ status: 400, body: { error: { code: 'invalid_request' } } });
    expect(await accountId(body.email)).toBeNull();
  });

  it('AC-AUTH-05 step one creates the account and sends the verification email without signing in', async () => {
    const body = signupBody();

    const response = await signUp(body);

    expect(response).toMatchObject({ status: 202, body: { email: body.email } });
    expect(response.headers.getSetCookie()).toEqual([]);
    const { data } = await admin.rpc('auth_email_status', { p_email: body.email });
    expect((data as { status: string }[])[0].status).toBe('unverified');
    expect(sentMail.verifications.filter((mail) => mail.email === body.email)).toHaveLength(1);
  });

  it('an unverified registration is replaced by a new step one', async () => {
    const first = signupBody();
    const second = { ...first, nickname: '第二次', password: 'second-pass2' };

    expect((await signUp(first)).status).toBe(202);
    expect((await signUp(second)).status).toBe(202);

    const verified = await callApi('POST /auth/email/verify', {
      body: { tokenHash: sentMail.lastVerification(first.email) },
      headers: csrf,
    });
    expect(verified.status).toBe(200);
    const id = await accountId(first.email);
    const { data } = await admin.auth.admin.getUserById(id!);
    expect(data.user?.user_metadata.nickname).toBe('第二次');
    expect((await logIn(first.email, 'second-pass2')).status).toBe(200);
    expect((await logIn(first.email, first.password)).status).toBe(401);
  });

  it('resend answers 204 for any email and sends only to an unverified account', async () => {
    const body = signupBody();
    await signUp(body);
    sentMail.clear();

    const unverified = await callApi('POST /auth/signup/resend', {
      body: { email: body.email, ...captcha },
      headers: csrf,
    });
    const verified = await callApi('POST /auth/signup/resend', {
      body: { email: user.email, ...captcha },
      headers: csrf,
    });
    const unknown = await callApi('POST /auth/signup/resend', {
      body: { email: newEmail(), ...captcha },
      headers: csrf,
    });

    expect([unverified.status, verified.status, unknown.status]).toEqual([204, 204, 204]);
    expect(sentMail.verifications.map((mail) => mail.email)).toEqual([body.email]);
  });
});

describe('resend when Supabase Auth refuses', () => {
  it('resend returns rate_limited when Supabase Auth refuses to send again so soon', async () => {
    const body = signupBody();
    await signUp(body);
    // 換成會被 Supabase Auth 頻率限制擋下的寄信實作（正式實作把 429 轉成 rate_limited）
    const throttled = createApp(
      createTestDeps({
        signUp: async () => undefined,
        sendPasswordResetCode: async () => undefined,
        resendSignup: async () => {
          throw new EndpointError('rate_limited');
        },
      }),
    );

    const response = await throttled.request('/api/v1/auth/signup/resend', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...csrf },
      body: JSON.stringify({ email: body.email, ...captcha }),
    });

    expect(response.status).toBe(429);
    await expect(response.json()).resolves.toEqual({ error: { code: 'rate_limited' } });
  });
});

describe('email verification', () => {
  it('AC-AUTH-06 the verification link signs the user in', async () => {
    const body = signupBody();
    await signUp(body);

    const response = await callApi<{ email: string }>('POST /auth/email/verify', {
      body: { tokenHash: sentMail.lastVerification(body.email) },
      headers: csrf,
    });

    expect(response).toMatchObject({
      status: 200,
      body: { email: body.email, emailVerified: true, hasProfile: false },
    });
    const session = await callApi('GET /auth/session', {
      headers: { Cookie: cookieHeader(response.headers) },
    });
    expect(session).toMatchObject({ status: 200, body: { hasProfile: false } });
  });

  it('a used verification link is rejected', async () => {
    const body = signupBody();
    await signUp(body);
    const tokenHash = sentMail.lastVerification(body.email);
    await callApi('POST /auth/email/verify', { body: { tokenHash }, headers: csrf });

    const again = await callApi('POST /auth/email/verify', { body: { tokenHash }, headers: csrf });

    expect(again).toMatchObject({
      status: 410,
      body: { error: { code: 'verification_link_invalid' } },
    });
    expect(again.headers.getSetCookie()).toEqual([]);
  });
});

describe('verification link origin', () => {
  // 允許清單由 Supabase Auth 依 additional_redirect_urls 判斷（design.md「驗證連結依請求來源回到前端」），
  // test:db 不寄真的信，這裡只確認 API 把請求的 origin 傳給寄信；連結實際開到哪裡在雲端手動驗證
  it.each([
    ['https://daemon-run.vercel.app', 'https://daemon-run.vercel.app'],
    ['http://localhost:5173', 'http://localhost:5173'],
    [undefined, undefined],
  ])(
    'AC-AUTH-06 the verification link returns to the frontend where sign-up was submitted：%s',
    async (origin, expected) => {
      const body = signupBody();
      signedUpEmails.push(body.email);
      const headers = { ...csrf, ...(origin ? { Origin: origin } : {}) };

      expect(
        (await callApi('POST /auth/signup', { body: { ...body, ...captcha }, headers })).status,
      ).toBe(202);
      expect(
        (
          await callApi('POST /auth/signup/resend', {
            body: { email: body.email, ...captcha },
            headers,
          })
        ).status,
      ).toBe(204);

      expect(sentMail.verifications.map((mail) => mail.redirectTo)).toEqual([expected, expected]);
    },
  );
});

describe('character creation', () => {
  it('AC-AUTH-14 completing character creation creates the profile', async () => {
    const { cookie } = await signUpAndVerify();

    const response = await callApi('POST /me/profile', {
      body: characterBody(),
      headers: { Cookie: cookie, ...csrf },
    });

    expect(response).toMatchObject({
      status: 201,
      body: {
        nickname: '新朋友',
        gender: 'female',
        heightCm: 170,
        weightKg: 60,
        timezone: 'Asia/Taipei',
        defaultActivityType: 'walk',
        dailyGoalMinutes: null,
      },
    });
    const session = await callApi('GET /auth/session', { headers: { Cookie: cookie } });
    expect(session).toMatchObject({ status: 200, body: { hasProfile: true } });
    const twice = await callApi('POST /me/profile', {
      body: characterBody(),
      headers: { Cookie: cookie, ...csrf },
    });
    expect(twice).toMatchObject({ status: 409, body: { error: { code: 'conflict' } } });
  });

  it.each([
    ['未選性別', { gender: undefined }],
    ['未填身高', { heightCm: undefined }],
    ['未填體重', { weightKg: undefined }],
    ['身高 300', { heightCm: 300 }],
    ['體重 500', { weightKg: 500 }],
  ])('AC-AUTH-04 missing or out-of-range character fields are rejected：%s', async (_, change) => {
    const { cookie } = await signUpAndVerify();

    const response = await callApi('POST /me/profile', {
      body: { ...characterBody(), ...change },
      headers: { Cookie: cookie, ...csrf },
    });

    expect(response).toMatchObject({ status: 400, body: { error: { code: 'invalid_request' } } });
    const profile = await callApi('GET /me/profile', { headers: { Cookie: cookie } });
    expect(profile).toMatchObject({ status: 409, body: { error: { code: 'profile_required' } } });
  });

  it('AC-AUTH-05 an unverified account cannot create the profile', async () => {
    const body = signupBody();
    await signUp(body);

    const login = await logIn(body.email, body.password);
    const wrong = await logIn(body.email, 'wrong-pass1');

    expect(login).toMatchObject({ status: 403, body: { error: { code: 'email_not_verified' } } });
    expect(login.headers.getSetCookie()).toEqual([]);
    expect(wrong).toMatchObject({ status: 401, body: { error: { code: 'invalid_credentials' } } });
    const { count } = await admin
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('id', (await accountId(body.email))!);
    expect(count).toBe(0);
  });

  it('endpoints that need the profile return profile_required before character creation', async () => {
    const { cookie } = await signUpAndVerify();

    const manual = await callApi('POST /activities/manual', {
      body: { type: 'walk', startedAt: Date.parse('2026-12-01T10:00:00Z'), elapsedSec: 1800 },
      headers: { Cookie: cookie, ...csrf },
    });

    expect(manual).toMatchObject({ status: 409, body: { error: { code: 'profile_required' } } });
    for (const route of [
      'GET /trends/summary?period=week&anchorDate=2026-12-01',
      'GET /trends/weekly-kcal?from=2026-11-01&to=2026-12-01',
      'GET /trends/personal-records',
    ]) {
      const trend = await callApi(route, { headers: { Cookie: cookie } });
      expect(trend, route).toMatchObject({
        status: 409,
        body: { error: { code: 'profile_required' } },
      });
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
      // 裝置識別（#40）不是登入憑證，效期 1 年
      expect(cookie).toMatch(
        cookie.startsWith('dr_device=') ? /Max-Age=31536000/ : /Max-Age=2592000/,
      );
    }
    const session = await callApi('GET /auth/session', {
      headers: { Cookie: cookieHeader(response.headers) },
    });
    expect(session.status).toBe(200);
  });

  it('AC-AUTH-08 a wrong password and an unknown email get the same error', async () => {
    const wrongPassword = await logIn(user.email, 'wrong-pass1');
    const unknownEmail = await logIn(newEmail(), 'wrong-pass1');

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
  it('signing out after the password was changed on another device still succeeds', async () => {
    const old = cookieHeader((await logIn(user.email, user.password)).headers);
    const other = cookieHeader((await logIn(user.email, user.password)).headers);
    const change = await callApi('PUT /me/password', {
      body: { currentPassword: user.password, newPassword: 'changed-pass1' },
      headers: { Cookie: other, ...csrf },
    });
    expect(change.status).toBe(204);

    const logout = await callApi('POST /auth/logout', { headers: { Cookie: old, ...csrf } });

    // 舊裝置的 session 已被撤銷：登入檢查就回傳 unauthorized，不會變成 500
    expect(logout).toMatchObject({ status: 401, body: { error: { code: 'unauthorized' } } });
  });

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

async function forgot(email: string) {
  return callApi('POST /auth/password/forgot', { body: { email, ...captcha }, headers: csrf });
}

async function verifyCode(email: string, code: string | undefined) {
  return callApi('POST /auth/password/verify', { body: { email, code }, headers: csrf });
}

/** 把這個信箱最近一次申請驗證碼的時間往前調，模擬時間經過 */
async function moveRequestBack(email: string, seconds: number) {
  const hash = await emailHash(email);
  const { data } = await admin
    .from('password_reset_codes')
    .select('sent_at')
    .eq('email_hash', hash)
    .single();
  const sentAt = new Date(Date.parse(data!.sent_at) - seconds * 1000).toISOString();
  const { error } = await admin
    .from('password_reset_codes')
    .update({ sent_at: sentAt })
    .eq('email_hash', hash);
  if (error) throw error;
}

/** 與輸入的驗證碼不同的 6 位數 */
const wrongCode = (code: string) => (code === '000000' ? '111111' : '000000');

describe('password reset', () => {
  it('AC-AUTH-11 forgot password answers the same for registered and unknown emails', async () => {
    const unknownEmail = newEmail();
    signedUpEmails.push(unknownEmail);

    const registered = await forgot(user.email);
    const unknown = await forgot(unknownEmail);

    expect(registered.status).toBe(204);
    expect(unknown.status).toBe(204);
    expect(unknown.body).toEqual(registered.body);
    expect(sentMail.resetCodes.map((mail) => mail.email)).toEqual([user.email]);
  });

  it('AC-AUTH-12 an expired, used or exhausted code is rejected：超過 30 分鐘', async () => {
    await forgot(user.email);
    const code = sentMail.lastResetCode(user.email)!;
    await moveRequestBack(user.email, 31 * 60);

    const response = await verifyCode(user.email, code);

    expect(response).toMatchObject({ status: 410, body: { error: { code: 'code_expired' } } });
    expect((await logIn(user.email, user.password)).status).toBe(200);
  });

  it('AC-AUTH-12 an expired, used or exhausted code is rejected：已用過', async () => {
    await forgot(user.email);
    const code = sentMail.lastResetCode(user.email)!;
    expect((await verifyCode(user.email, code)).status).toBe(204);

    const again = await verifyCode(user.email, code);

    expect(again).toMatchObject({ status: 410, body: { error: { code: 'code_expired' } } });
  });

  it('AC-AUTH-12 an expired, used or exhausted code is rejected：已輸錯 3 次', async () => {
    await forgot(user.email);
    const code = sentMail.lastResetCode(user.email)!;
    for (let attempt = 0; attempt < 3; attempt += 1) await verifyCode(user.email, wrongCode(code));

    const correct = await verifyCode(user.email, code);

    expect(correct).toMatchObject({ status: 410, body: { error: { code: 'code_expired' } } });
    expect((await logIn(user.email, user.password)).status).toBe(200);
  });

  it('AC-AUTH-12 concurrent attempts cannot claim more than 3 tries', async () => {
    await forgot(user.email);
    const hash = await emailHash(user.email);

    // 每次驗證前先原子地扣一次機會；同時送出 6 個也只有 3 個拿得到（剩餘次數 2、1、0）
    const claims = await Promise.all(
      Array.from({ length: 6 }, () =>
        admin.rpc('claim_password_reset_attempt', { p_email_hash: hash }),
      ),
    );

    for (const claim of claims) expect(claim.error).toBeNull();
    const granted = claims.map((claim) => claim.data).filter((left) => left !== null);
    expect(granted.toSorted()).toEqual([0, 1, 2]);
    const correct = await verifyCode(user.email, sentMail.lastResetCode(user.email));
    expect(correct).toMatchObject({ status: 410, body: { error: { code: 'code_expired' } } });
  });

  it('AC-AUTH-15 a wrong code reports the remaining attempts', async () => {
    await forgot(user.email);
    const code = sentMail.lastResetCode(user.email)!;

    const first = await verifyCode(user.email, wrongCode(code));
    const second = await verifyCode(user.email, wrongCode(code));

    expect(first).toMatchObject({
      status: 422,
      body: { error: { code: 'code_invalid', remainingAttempts: 2 } },
    });
    expect(second).toMatchObject({
      status: 422,
      body: { error: { code: 'code_invalid', remainingAttempts: 1 } },
    });
  });

  it('AC-AUTH-16 a new code cannot be requested within 60 seconds', async () => {
    expect((await forgot(user.email)).status).toBe(204);

    const tooSoon = await forgot(user.email);
    await moveRequestBack(user.email, 61);
    const later = await forgot(user.email);

    expect(tooSoon).toMatchObject({ status: 429, body: { error: { code: 'rate_limited' } } });
    expect(later.status).toBe(204);
    expect(sentMail.resetCodes).toHaveLength(2);
  });

  it('AC-AUTH-13 the new password replaces the old one', async () => {
    const otherSession = cookieHeader((await logIn(user.email, user.password)).headers);
    await forgot(user.email);
    const verified = await verifyCode(user.email, sentMail.lastResetCode(user.email));

    const response = await callApi('POST /auth/password/reset', {
      body: { password: 'brand-new-pass1' },
      headers: { Cookie: cookieHeader(verified.headers), ...csrf },
    });

    expect(response.status).toBe(204);
    expect((await logIn(user.email, user.password)).body).toEqual({
      error: { code: 'invalid_credentials' },
    });
    expect((await logIn(user.email, 'brand-new-pass1')).status).toBe(200);
    const old = await callApi('GET /activities', { headers: { Cookie: otherSession } });
    expect(old.status).toBe(401);
  });

  it('the reset endpoint without a verified code returns code_expired', async () => {
    const response = await callApi('POST /auth/password/reset', {
      body: { password: 'brand-new-pass1' },
      headers: csrf,
    });

    expect(response).toMatchObject({ status: 410, body: { error: { code: 'code_expired' } } });
  });
});

describe('changing the password', () => {
  it('AC-ACC-01 a wrong current password leaves the password unchanged', async () => {
    const response = await callApi('PUT /me/password', {
      user,
      body: { currentPassword: 'wrong-pass1', newPassword: 'another-pass1' },
    });

    expect(response).toMatchObject({ status: 401, body: { error: { code: 'invalid_password' } } });
    expect((await logIn(user.email, user.password)).status).toBe(200);
  });

  it('AC-ACC-02 changing the password signs out the other session', async () => {
    const first = cookieHeader((await logIn(user.email, user.password)).headers);
    const second = cookieHeader((await logIn(user.email, user.password)).headers);

    const change = await callApi('PUT /me/password', {
      body: { currentPassword: user.password, newPassword: 'changed-pass1' },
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

  it('the new password follows the sign-up rules', async () => {
    const response = await callApi('PUT /me/password', {
      user,
      body: { currentPassword: user.password, newPassword: 'onlyletters' },
    });

    expect(response).toMatchObject({ status: 400, body: { error: { code: 'invalid_request' } } });
  });
});

// NFR-AUTH-07：註冊、重寄驗證信、登入、申請忘記密碼驗證碼要先通過機器人驗證（215-abuse-protection）
describe('bot check', () => {
  const rejected = { captchaToken: 'rejected-by-turnstile' };

  it.each([
    ['POST /auth/signup', 'missing', () => signupBody(), {}],
    ['POST /auth/signup/resend', 'rejected', () => ({ email: newEmail() }), rejected],
    [
      'POST /auth/login',
      'rejected',
      () => ({ email: newEmail(), password: 'correct-pass1' }),
      rejected,
    ],
    ['POST /auth/password/forgot', 'missing', () => ({ email: newEmail() }), {}],
  ])(
    'AC-AUTH-21 a failed or missing bot check is rejected without email or lockout：%s（token %s）',
    async (route, _kind, body, token) => {
      const request = body();
      if (route === 'POST /auth/signup') signedUpEmails.push(request.email as string);

      const response = await callApi(route, { body: { ...request, ...token }, headers: csrf });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: { code: 'captcha_failed' } });
      expect(sentMail.verifications).toEqual([]);
      expect(sentMail.resetCodes).toEqual([]);
    },
  );

  it('AC-AUTH-21 failed bot checks do not lock the account', async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await callApi('POST /auth/login', {
        body: { email: user.email, password: 'wrong-pass1', ...rejected },
        headers: csrf,
      });
      expect(response.body).toEqual({ error: { code: 'captcha_failed' } });
    }

    expect((await logIn(user.email, user.password)).status).toBe(200);
  });

  it('AC-AUTH-22 a passing bot check keeps the existing behavior', async () => {
    const body = signupBody();
    expect((await signUp(body)).status).toBe(202);
    expect(sentMail.lastVerification(body.email)).toBeDefined();

    const signedIn = await logIn(user.email, user.password);
    expect(signedIn.status).toBe(200);
    expect(signedIn.body.id).toBe(user.id);
    const cookies = signedIn.headers.getSetCookie().map((cookie) => cookie.split('=')[0]);
    expect(cookies).toEqual(expect.arrayContaining(['dr_access', 'dr_refresh']));

    expect((await forgot(user.email)).status).toBe(204);
    expect(sentMail.lastResetCode(user.email)).toMatch(/^\d{6}$/);
  });
});

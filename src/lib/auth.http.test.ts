import { afterEach, expect, it, vi } from 'vitest';

import { apiClient } from './apiClient';
import { ApiError } from './apiError';
import { httpAuthService } from './auth.http';

const USER = {
  id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
  email: 'ming@example.com',
  emailVerified: true,
  hasProfile: true,
  hasPassword: true,
  googleLinked: false,
};

afterEach(() => {
  vi.restoreAllMocks();
});

it('FR-AUTH-06 登入呼叫 POST /auth/login 並回傳使用者', async () => {
  const post = vi.spyOn(apiClient, 'post').mockResolvedValue(USER);

  const user = await httpAuthService.login({
    email: USER.email,
    password: 'abcd1234',
    captchaToken: 'token-1',
  });

  expect(post).toHaveBeenCalledWith(
    '/auth/login',
    expect.objectContaining({
      body: { email: USER.email, password: 'abcd1234', captchaToken: 'token-1' },
    }),
  );
  expect(user).toEqual(USER);
});

it('FR-AUTH-08 登出呼叫 POST /auth/logout', async () => {
  const post = vi.spyOn(apiClient, 'post').mockResolvedValue(undefined);

  await httpAuthService.logout();

  expect(post).toHaveBeenCalledWith('/auth/logout');
});

it('AC-AUTH-07 已登入時回傳目前使用者', async () => {
  vi.spyOn(apiClient, 'get').mockResolvedValue(USER);

  await expect(httpAuthService.getCurrentUser()).resolves.toEqual(USER);
});

it('沒有登入（unauthorized）時回傳 null', async () => {
  vi.spyOn(apiClient, 'get').mockRejectedValue(new ApiError(401, 'unauthorized'));

  await expect(httpAuthService.getCurrentUser()).resolves.toBeNull();
});

it('其他錯誤照常丟出', async () => {
  const error = new ApiError(0, 'network');
  vi.spyOn(apiClient, 'get').mockRejectedValue(error);

  await expect(httpAuthService.getCurrentUser()).rejects.toBe(error);
});

it('FR-AUTH-01 註冊呼叫 POST /auth/signup', async () => {
  const post = vi.spyOn(apiClient, 'post').mockResolvedValue(undefined);
  const input = {
    nickname: '小明',
    email: USER.email,
    password: 'abcd1234',
    captchaToken: 'token-1',
  };

  await httpAuthService.signup(input);

  expect(post).toHaveBeenCalledWith('/auth/signup', { body: input });
});

it('FR-AUTH-03 重寄驗證信呼叫 POST /auth/signup/resend', async () => {
  const post = vi.spyOn(apiClient, 'post').mockResolvedValue(undefined);

  await httpAuthService.resendSignup(USER.email, 'token-1');

  expect(post).toHaveBeenCalledWith('/auth/signup/resend', {
    body: { email: USER.email, captchaToken: 'token-1' },
  });
});

it('AC-AUTH-06 驗證連結送出 tokenHash 並回傳登入的使用者', async () => {
  const post = vi
    .spyOn(apiClient, 'post')
    .mockResolvedValue({ ...USER, hasProfile: false, hasPassword: true, googleLinked: false });

  const user = await httpAuthService.verifyEmail('hash-123');

  expect(post).toHaveBeenCalledWith(
    '/auth/email/verify',
    expect.objectContaining({ body: { tokenHash: 'hash-123' } }),
  );
  expect(user.hasProfile).toBe(false);
});

it('FR-AUTH-02 建立角色呼叫 POST /me/profile', async () => {
  const post = vi.spyOn(apiClient, 'post').mockResolvedValue({});
  const input = {
    gender: 'female' as const,
    heightCm: 160,
    weightKg: 50,
    timezone: 'Asia/Taipei',
  };

  await httpAuthService.createProfile(input);

  expect(post).toHaveBeenCalledWith('/me/profile', expect.objectContaining({ body: input }));
});

it('FR-AUTH-09 忘記密碼、驗證碼與重設密碼呼叫對應的路徑', async () => {
  const post = vi.spyOn(apiClient, 'post').mockResolvedValue(undefined);

  await httpAuthService.forgotPassword(USER.email, 'token-1');
  await httpAuthService.verifyResetCode({ email: USER.email, code: '123456' });
  await httpAuthService.resetPassword({ password: 'newpass99' });

  expect(post).toHaveBeenNthCalledWith(1, '/auth/password/forgot', {
    body: { email: USER.email, captchaToken: 'token-1' },
  });
  expect(post).toHaveBeenNthCalledWith(2, '/auth/password/verify', {
    body: { email: USER.email, code: '123456' },
  });
  expect(post).toHaveBeenNthCalledWith(3, '/auth/password/reset', {
    body: { password: 'newpass99' },
  });
});

it('AC-AUTH-15 驗證碼錯誤時把剩餘次數傳給頁面', async () => {
  vi.spyOn(apiClient, 'post').mockRejectedValue(new ApiError(400, 'code_invalid', 2));

  await expect(
    httpAuthService.verifyResetCode({ email: USER.email, code: '000000' }),
  ).rejects.toMatchObject({ code: 'code_invalid', remainingAttempts: 2 });
});

import { afterEach, expect, it, vi } from 'vitest';

import { apiClient } from './apiClient';
import { ApiError } from './apiError';
import { httpAuthService } from './auth.http';

const USER = {
  id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
  email: 'ming@example.com',
  emailVerified: true,
  hasProfile: true,
};

afterEach(() => {
  vi.restoreAllMocks();
});

it('FR-AUTH-06 登入呼叫 POST /auth/login 並回傳使用者', async () => {
  const post = vi.spyOn(apiClient, 'post').mockResolvedValue(USER);

  const user = await httpAuthService.login({ email: USER.email, password: 'abcd1234' });

  expect(post).toHaveBeenCalledWith(
    '/auth/login',
    expect.objectContaining({ body: { email: USER.email, password: 'abcd1234' } }),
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

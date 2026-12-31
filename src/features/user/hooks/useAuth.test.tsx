import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor, act } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import { AuthProvider } from '@/features/user/components/auth/AuthProvider';
import { authKeys } from '@/features/user/queryKeys';
import { ApiError } from '@/lib/apiError';
import { authService } from '@/lib/auth';

import { useAuth } from './useAuth';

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

function setup() {
  const queryClient = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
  return { queryClient, ...renderHook(() => useAuth(), { wrapper }) };
}

it('AC-AUTH-07 已有登入狀態時啟動後直接是已登入', async () => {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(USER);
  const { result } = setup();

  expect(result.current.status).toBe('loading');
  await waitFor(() => expect(result.current.status).toBe('signedIn'));
  expect(result.current.user).toEqual(USER);
});

it('沒有登入時是未登入', async () => {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(null);
  const { result } = setup();

  await waitFor(() => expect(result.current.status).toBe('signedOut'));
  expect(result.current.user).toBeNull();
});

it('FR-AUTH-06 登入成功後變成已登入', async () => {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(null);
  vi.spyOn(authService, 'login').mockResolvedValue(USER);
  const { result } = setup();
  await waitFor(() => expect(result.current.status).toBe('signedOut'));

  await act(() => result.current.login({ email: USER.email, password: 'abcd1234' }));

  await waitFor(() => expect(result.current.status).toBe('signedIn'));
  expect(result.current.user).toEqual(USER);
});

it('AC-AUTH-10 登出後清除其他快取並變成未登入', async () => {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(USER);
  vi.spyOn(authService, 'logout').mockResolvedValue();
  const { result, queryClient } = setup();
  await waitFor(() => expect(result.current.status).toBe('signedIn'));
  queryClient.setQueryData(['activities', 'list'], [{ id: 'a1' }]);

  await act(() => result.current.logout());

  await waitFor(() => expect(result.current.status).toBe('signedOut'));
  expect(queryClient.getQueryData(['activities', 'list'])).toBeUndefined();
  expect(queryClient.getQueryData(authKeys.session())).toBeNull();
});

it('AC-AUTH-10 自己登出後記住是登出，再登入後重新計算', async () => {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(USER);
  vi.spyOn(authService, 'logout').mockResolvedValue();
  vi.spyOn(authService, 'login').mockResolvedValue(USER);
  const { result } = setup();
  await waitFor(() => expect(result.current.status).toBe('signedIn'));
  expect(result.current.hasLoggedOut).toBe(false);

  await act(() => result.current.logout());
  await waitFor(() => expect(result.current.status).toBe('signedOut'));
  expect(result.current.hasLoggedOut).toBe(true);

  await act(() => result.current.login({ email: USER.email, password: 'abcd1234' }));
  await waitFor(() => expect(result.current.status).toBe('signedIn'));
  expect(result.current.hasLoggedOut).toBe(false);
});

it('登出失敗時仍是已登入，不算登出', async () => {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(USER);
  vi.spyOn(authService, 'logout').mockRejectedValue(new ApiError(0, 'network'));
  const { result } = setup();
  await waitFor(() => expect(result.current.status).toBe('signedIn'));

  await act(() => expect(result.current.logout()).rejects.toThrow());

  expect(result.current.status).toBe('signedIn');
  expect(result.current.hasLoggedOut).toBe(false);
});

it('不在 AuthProvider 裡使用時丟出錯誤', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => renderHook(() => useAuth())).toThrow('useAuth 必須在 AuthProvider 裡使用');
});

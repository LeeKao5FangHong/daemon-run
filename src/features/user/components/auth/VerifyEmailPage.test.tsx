import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';

import { authKeys } from '@/features/user/queryKeys';
import { ApiError } from '@/lib/apiError';
import { authService } from '@/lib/auth';

import { VerifyEmailPage } from './VerifyEmailPage';

const USER = {
  id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
  email: 'ming@example.com',
  emailVerified: true,
  hasProfile: false,
  hasPassword: true,
  googleLinked: false,
};

afterEach(() => {
  vi.restoreAllMocks();
});

function renderAt(path: string) {
  const queryClient = new QueryClient();
  const router = createMemoryRouter(
    [
      { path: '/register/verified', element: <VerifyEmailPage /> },
      { path: '/register/profile', element: <p>建立角色頁</p> },
      { path: '/register', element: <p>註冊頁</p> },
      { path: '/login', element: <p>登入頁</p> },
    ],
    { initialEntries: [path] },
  );
  render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>,
  );
  return { router, queryClient };
}

it('AC-AUTH-06 點擊驗證連結後顯示註冊成功與「已驗證完成」', async () => {
  const verify = vi.spyOn(authService, 'verifyEmail').mockResolvedValue(USER);
  const { queryClient } = renderAt('/register/verified?token_hash=hash-123');

  expect(await screen.findByRole('heading', { name: '註冊成功！' })).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('已驗證完成');
  // 連結只能用一次：StrictMode 重複掛載也只送一次
  expect(verify).toHaveBeenCalledOnce();
  expect(verify).toHaveBeenCalledWith('hash-123');
  // 驗證後已登入
  expect(queryClient.getQueryData(authKeys.session())).toEqual(USER);
});

it('FR-AUTH-13 按「建立角色」進入建立角色頁', async () => {
  const user = userEvent.setup();
  vi.spyOn(authService, 'verifyEmail').mockResolvedValue(USER);
  const { router } = renderAt('/register/verified?token_hash=hash-123');

  await user.click(await screen.findByRole('button', { name: '建立角色' }));

  expect(router.state.location.pathname).toBe('/register/profile');
});

it('驗證連結失效時提供重新註冊與前往登入', async () => {
  const user = userEvent.setup();
  vi.spyOn(authService, 'verifyEmail').mockRejectedValue(
    new ApiError(400, 'verification_link_invalid'),
  );
  const { router } = renderAt('/register/verified?token_hash=used');

  expect(await screen.findByRole('heading', { name: '驗證連結已失效' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '重新註冊' })).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: '前往登入' }));

  expect(router.state.location.pathname).toBe('/login');
});

it('網址沒有 token_hash 時直接顯示連結已失效，不呼叫 API', () => {
  const verify = vi.spyOn(authService, 'verifyEmail');
  renderAt('/register/verified');

  expect(screen.getByRole('heading', { name: '驗證連結已失效' })).toBeInTheDocument();
  expect(verify).not.toHaveBeenCalled();
});

it('NFR-COM-08 網路錯誤時可以重試', async () => {
  vi.spyOn(authService, 'verifyEmail').mockRejectedValue(new ApiError(0, 'network'));
  renderAt('/register/verified?token_hash=hash-123');

  expect(await screen.findByRole('button', { name: '重試' })).toBeInTheDocument();
});

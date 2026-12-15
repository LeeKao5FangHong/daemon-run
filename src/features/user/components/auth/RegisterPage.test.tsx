import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/apiError';
import { authService } from '@/lib/auth';

import { RegisterPage } from './RegisterPage';

afterEach(() => {
  vi.restoreAllMocks();
});

function renderRegister() {
  const router = createMemoryRouter(
    [
      { path: '/register', element: <RegisterPage /> },
      { path: '/login', element: <p>登入頁</p> },
    ],
    { initialEntries: ['/register'] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('暱稱'), '阿明');
  await user.type(screen.getByLabelText('信箱'), 'ming@example.com');
  await user.type(screen.getByLabelText('密碼'), 'abcd1234');
  await user.type(screen.getByLabelText('確認密碼'), 'abcd1234');
  await user.click(screen.getByRole('button', { name: '下一步' }));
}

it('依設計稿顯示標題與第一步', () => {
  renderRegister();

  expect(screen.getByRole('heading', { name: '建立帳號' })).toBeInTheDocument();
  expect(screen.getByText('開啟你的運動之旅')).toBeInTheDocument();
  expect(screen.getByText('帳號資料').closest('li')).toHaveAttribute('aria-current', 'step');
});

it('AC-AUTH-05 送出後顯示「請到信箱驗證」提示條並可重寄', async () => {
  const user = userEvent.setup();
  const signup = vi.spyOn(authService, 'signup').mockResolvedValue();
  const resend = vi.spyOn(authService, 'resendSignup').mockResolvedValue();
  renderRegister();

  await fillAndSubmit(user);

  expect(signup).toHaveBeenCalledWith({
    nickname: '阿明',
    email: 'ming@example.com',
    password: 'abcd1234',
  });
  expect(await screen.findByText('請到信箱驗證')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: '重寄驗證信' }));

  expect(resend).toHaveBeenCalledWith('ming@example.com');
  expect(await screen.findByText('驗證信已重寄')).toBeInTheDocument();
});

it('AC-AUTH-03 信箱已註冊時顯示兩個按鈕，按「前往登入」回到登入頁', async () => {
  const user = userEvent.setup();
  vi.spyOn(authService, 'signup').mockRejectedValue(new ApiError(409, 'email_taken'));
  const router = renderRegister();

  await fillAndSubmit(user);

  expect(await screen.findByText('此信箱已註冊')).toBeInTheDocument();
  expect(screen.getByText('這個信箱已經建立過帳號，要直接登入嗎？')).toBeInTheDocument();
  expect(screen.queryByText('請到信箱驗證')).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: '前往登入' }));

  expect(router.state.location.pathname).toBe('/login');
});

it('NFR-COM-08 其他錯誤以一般用語提示，不顯示錯誤碼', async () => {
  const user = userEvent.setup();
  vi.spyOn(authService, 'signup').mockRejectedValue(new ApiError(429, 'rate_limited'));
  renderRegister();

  await fillAndSubmit(user);

  expect(await screen.findByText('操作太頻繁，請稍後再試')).toBeInTheDocument();
  expect(screen.queryByText('請到信箱驗證')).not.toBeInTheDocument();
});

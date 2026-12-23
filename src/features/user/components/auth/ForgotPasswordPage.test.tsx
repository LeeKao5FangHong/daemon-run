import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/apiError';
import { authService } from '@/lib/auth';
import { TEST_CAPTCHA_TOKEN, turnstileDouble } from '@/test/turnstileDouble';

import { ForgotPasswordPage } from './ForgotPasswordPage';

afterEach(() => {
  vi.restoreAllMocks();
});

function renderForgot() {
  const router = createMemoryRouter(
    [
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/forgot-password/verify', element: <p>驗證碼頁</p> },
    ],
    { initialEntries: ['/forgot-password'] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

it('依設計稿顯示標題與說明，只要求信箱', () => {
  renderForgot();

  expect(screen.getByRole('heading', { name: '忘記密碼' })).toBeInTheDocument();
  expect(screen.getByText(/輸入註冊時的信箱\s*我們會寄送 6 位數驗證碼給你/)).toBeInTheDocument();
  expect(screen.getByLabelText('信箱')).toBeInTheDocument();
});

it('FR-AUTH-05 信箱格式不正確時不能送出', async () => {
  const user = userEvent.setup();
  renderForgot();

  await user.type(screen.getByLabelText('信箱'), 'abc@');
  await user.tab();

  expect(screen.getByText('信箱格式不正確')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '發送驗證碼' })).toBeDisabled();
});

it.each([
  ['已註冊', 'esther@mail.com'],
  ['未註冊', 'nobody@mail.com'],
])('AC-AUTH-11 %s的信箱都進入驗證碼畫面並帶入信箱', async (_case, email) => {
  const user = userEvent.setup();
  const forgot = vi.spyOn(authService, 'forgotPassword').mockResolvedValue();
  const router = renderForgot();

  await user.type(screen.getByLabelText('信箱'), email);
  await user.click(screen.getByRole('button', { name: '發送驗證碼' }));

  expect(await screen.findByText('驗證碼頁')).toBeInTheDocument();
  expect(forgot).toHaveBeenCalledWith(email, TEST_CAPTCHA_TOKEN);
  expect(router.state.location.state).toEqual({ email });
});

it('NFR-COM-08 申請太頻繁時以一般用語提示並停在原頁', async () => {
  const user = userEvent.setup();
  vi.spyOn(authService, 'forgotPassword').mockRejectedValue(new ApiError(429, 'rate_limited'));
  const router = renderForgot();

  await user.type(screen.getByLabelText('信箱'), 'esther@mail.com');
  await user.click(screen.getByRole('button', { name: '發送驗證碼' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('操作太頻繁，請稍後再試');
  expect(router.state.location.pathname).toBe('/forgot-password');
});

it('按左上角返回回到登入頁', async () => {
  const user = userEvent.setup();
  const router = createMemoryRouter(
    [
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/login', element: <p>登入頁</p> },
    ],
    { initialEntries: ['/forgot-password'] },
  );
  render(<RouterProvider router={router} />);

  await user.click(screen.getByRole('button', { name: '返回' }));

  expect(screen.getByText('登入頁')).toBeInTheDocument();
});

it('從設定新密碼頁返回時自動填好信箱，可以直接重新發送', async () => {
  const user = userEvent.setup();
  const forgot = vi.spyOn(authService, 'forgotPassword').mockResolvedValue();
  const router = createMemoryRouter(
    [
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/forgot-password/verify', element: <p>驗證碼頁</p> },
    ],
    { initialEntries: [{ pathname: '/forgot-password', state: { email: 'esther@mail.com' } }] },
  );
  render(<RouterProvider router={router} />);

  expect(screen.getByLabelText('信箱')).toHaveValue('esther@mail.com');

  await user.click(await screen.findByRole('button', { name: '發送驗證碼' }));

  expect(await screen.findByText('驗證碼頁')).toBeInTheDocument();
  expect(forgot).toHaveBeenCalledWith('esther@mail.com', TEST_CAPTCHA_TOKEN);
});

// NFR-AUTH-07：申請忘記密碼驗證碼要先通過機器人驗證（215-abuse-protection）
it('AC-AUTH-21 a failed bot check asks the visitor to verify again：還沒有驗證結果時不送出', async () => {
  const user = userEvent.setup();
  turnstileDouble.mode = 'none';
  const forgot = vi.spyOn(authService, 'forgotPassword').mockResolvedValue();
  const router = renderForgot();

  await user.type(screen.getByLabelText('信箱'), 'esther@mail.com');
  await user.click(screen.getByRole('button', { name: '發送驗證碼' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('請重新完成驗證');
  expect(forgot).not.toHaveBeenCalled();
  expect(router.state.location.pathname).toBe('/forgot-password');
  expect(turnstileDouble.resets).toContain('forgot_password');
});

it('AC-AUTH-21 a failed bot check asks the visitor to verify again：API 回 captcha_failed', async () => {
  const user = userEvent.setup();
  vi.spyOn(authService, 'forgotPassword').mockRejectedValue(new ApiError(400, 'captcha_failed'));
  const router = renderForgot();

  await user.type(screen.getByLabelText('信箱'), 'esther@mail.com');
  await user.click(screen.getByRole('button', { name: '發送驗證碼' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('請重新完成驗證');
  expect(router.state.location.pathname).toBe('/forgot-password');
  expect(turnstileDouble.resets).toContain('forgot_password');
});

it('AC-AUTH-22 a passed bot check keeps the existing flow', async () => {
  const user = userEvent.setup();
  const forgot = vi.spyOn(authService, 'forgotPassword').mockResolvedValue();
  renderForgot();

  await user.type(screen.getByLabelText('信箱'), 'esther@mail.com');
  await user.click(screen.getByRole('button', { name: '發送驗證碼' }));

  expect(await screen.findByText('驗證碼頁')).toBeInTheDocument();
  expect(forgot).toHaveBeenCalledWith('esther@mail.com', TEST_CAPTCHA_TOKEN);
});

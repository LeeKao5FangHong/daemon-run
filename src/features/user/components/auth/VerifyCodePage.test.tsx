import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';

import { readLoginNotice } from '@/features/user/authRoutes';
import { ApiError } from '@/lib/apiError';
import { authService } from '@/lib/auth';
import { TEST_CAPTCHA_TOKEN, turnstileDouble } from '@/test/turnstileDouble';

import { VerifyCodePage } from './VerifyCodePage';

const EMAIL = 'esther@mail.com';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

// 登入頁只顯示帶回來的提示，確認導頁時帶了什麼
function LoginProbe() {
  const location = useLocation();
  return <p>登入頁：{readLoginNotice(location.state)?.message}</p>;
}

function renderVerify(state: unknown = { email: EMAIL }) {
  const router = createMemoryRouter(
    [
      { path: '/forgot-password/verify', element: <VerifyCodePage /> },
      { path: '/forgot-password/reset', element: <p>重設密碼頁</p> },
      { path: '/forgot-password', element: <p>忘記密碼頁</p> },
      { path: '/login', element: <LoginProbe /> },
    ],
    { initialEntries: [{ pathname: '/forgot-password/verify', state }] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

async function enterCode(user: ReturnType<typeof userEvent.setup>, code: string) {
  await user.click(screen.getByLabelText('驗證碼第 1 位'));
  await user.paste(code);
  await user.click(screen.getByRole('button', { name: '確認' }));
}

it('AC-AUTH-11 顯示「驗證碼已寄至」與遮罩後的信箱', () => {
  renderVerify();

  expect(screen.getByRole('heading', { name: '輸入驗證碼' })).toBeInTheDocument();
  expect(screen.getByText('驗證碼已寄至 es***@mail.com')).toBeInTheDocument();
});

it('輸滿 6 碼前「確認」不可按', async () => {
  const user = userEvent.setup();
  renderVerify();

  await user.click(screen.getByLabelText('驗證碼第 1 位'));
  await user.paste('123');

  expect(screen.getByRole('button', { name: '確認' })).toBeDisabled();
});

it('驗證碼正確時進入設定新密碼並帶入信箱', async () => {
  const user = userEvent.setup();
  const verify = vi.spyOn(authService, 'verifyResetCode').mockResolvedValue();
  const router = renderVerify();

  await enterCode(user, '381409');

  expect(await screen.findByText('重設密碼頁')).toBeInTheDocument();
  expect(verify).toHaveBeenCalledWith({ email: EMAIL, code: '381409' });
  expect(router.state.location.state).toEqual({ email: EMAIL });
});

it('AC-AUTH-15 輸錯時顯示剩餘次數並遞減', async () => {
  const user = userEvent.setup();
  vi.spyOn(authService, 'verifyResetCode')
    .mockRejectedValueOnce(new ApiError(400, 'code_invalid', 2))
    .mockRejectedValueOnce(new ApiError(400, 'code_invalid', 1));
  renderVerify();

  await enterCode(user, '000000');
  expect(await screen.findByText('驗證碼錯誤，請重新輸入（剩餘 2 次）')).toBeInTheDocument();

  await enterCode(user, '111111');
  expect(await screen.findByText('驗證碼錯誤，請重新輸入（剩餘 1 次）')).toBeInTheDocument();
});

it.each([
  ['已過期或已用過', new ApiError(400, 'code_expired')],
  ['第 3 次輸錯', new ApiError(400, 'code_invalid', 0)],
])('AC-AUTH-12 驗證碼%s時回到登入頁並提示已失效', async (_case, error) => {
  const user = userEvent.setup();
  vi.spyOn(authService, 'verifyResetCode').mockRejectedValue(error);
  renderVerify();

  await enterCode(user, '000000');

  expect(await screen.findByText('登入頁：驗證碼已失效，請重新申請')).toBeInTheDocument();
});

it('AC-AUTH-16 滿 60 秒後重新發送並重新倒數', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
  const forgot = vi.spyOn(authService, 'forgotPassword').mockResolvedValue();
  renderVerify();

  expect(screen.getByRole('button', { name: '沒收到？ 60 秒後可重新發送' })).toBeDisabled();

  act(() => vi.advanceTimersByTime(60_000));
  await user.click(screen.getByRole('button', { name: '重新發送驗證碼' }));

  expect(forgot).toHaveBeenCalledWith(EMAIL, TEST_CAPTCHA_TOKEN);
  expect(screen.getByRole('button', { name: '沒收到？ 60 秒後可重新發送' })).toBeDisabled();
});

it('重新整理後沒有信箱時回到忘記密碼頁', () => {
  renderVerify(null);

  expect(screen.getByText('忘記密碼頁')).toBeInTheDocument();
});

it('按左上角返回回到忘記密碼頁', async () => {
  const user = userEvent.setup();
  renderVerify();

  await user.click(screen.getByRole('button', { name: '返回' }));

  expect(screen.getByText('忘記密碼頁')).toBeInTheDocument();
});

// NFR-AUTH-07：重新發送驗證碼也要先通過機器人驗證（215-abuse-protection）
it('重新發送沒通過機器人驗證時提示重新驗證（AC-AUTH-21）', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
  vi.spyOn(authService, 'forgotPassword').mockRejectedValue(new ApiError(400, 'captcha_failed'));
  renderVerify();

  act(() => vi.advanceTimersByTime(60_000));
  await user.click(screen.getByRole('button', { name: '重新發送驗證碼' }));

  expect(await screen.findByText('請重新完成驗證')).toBeInTheDocument();
  expect(turnstileDouble.resets).toContain('forgot_password');
});

it('重新發送時還沒有驗證結果就不送出（AC-AUTH-21）', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
  turnstileDouble.mode = 'none';
  const forgot = vi.spyOn(authService, 'forgotPassword').mockResolvedValue();
  renderVerify();

  act(() => vi.advanceTimersByTime(60_000));
  await user.click(screen.getByRole('button', { name: '重新發送驗證碼' }));

  expect(await screen.findByText('請重新完成驗證')).toBeInTheDocument();
  expect(forgot).not.toHaveBeenCalled();
});

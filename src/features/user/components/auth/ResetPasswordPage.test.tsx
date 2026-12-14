import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';

import { readLoginNotice, readResetFlowEmail } from '@/features/user/authRoutes';
import { ApiError } from '@/lib/apiError';
import { authService } from '@/lib/auth';

import { ResetPasswordPage } from './ResetPasswordPage';

const EMAIL = 'esther@mail.com';

afterEach(() => {
  vi.restoreAllMocks();
});

// 只顯示帶過去的資料，確認導頁時帶了什麼
function LoginProbe() {
  const location = useLocation();
  const notice = readLoginNotice(location.state);
  return <p>{`登入頁：${notice?.tone ?? ''} ${notice?.message ?? ''}`}</p>;
}

function ForgotProbe() {
  const location = useLocation();
  return <p>{`忘記密碼頁：${readResetFlowEmail(location.state) ?? ''}`}</p>;
}

function renderReset(state: unknown = { email: EMAIL }) {
  const router = createMemoryRouter(
    [
      { path: '/forgot-password/reset', element: <ResetPasswordPage /> },
      { path: '/forgot-password', element: <ForgotProbe /> },
      { path: '/login', element: <LoginProbe /> },
    ],
    { initialEntries: [{ pathname: '/forgot-password/reset', state }] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>, confirm = 'newpass99') {
  await user.type(screen.getByLabelText('輸入新密碼'), 'newpass99');
  await user.type(screen.getByLabelText('再次輸入新密碼確認'), confirm);
  await user.click(screen.getByRole('button', { name: '完成' }));
}

it('依設計稿顯示標題、兩個密碼欄與密碼規則', () => {
  renderReset();

  expect(screen.getByRole('heading', { name: '設定新密碼' })).toBeInTheDocument();
  expect(screen.getByLabelText('輸入新密碼')).toBeInTheDocument();
  expect(screen.getByLabelText('再次輸入新密碼確認')).toBeInTheDocument();
  expect(screen.getByText('密碼規則')).toBeInTheDocument();
});

it('AC-AUTH-13 設定新密碼後顯示完成並導回登入頁', async () => {
  const user = userEvent.setup();
  const reset = vi.spyOn(authService, 'resetPassword').mockResolvedValue();
  renderReset();

  await fillAndSubmit(user);

  expect(reset).toHaveBeenCalledWith({ password: 'newpass99' });
  expect(await screen.findByText('登入頁：success 密碼已重設，請用新密碼登入')).toBeInTheDocument();
});

it('FR-AUTH-05 兩次密碼不同時「完成」不可按', async () => {
  const user = userEvent.setup();
  const reset = vi.spyOn(authService, 'resetPassword');
  renderReset();

  await user.type(screen.getByLabelText('輸入新密碼'), 'newpass99');
  await user.type(screen.getByLabelText('再次輸入新密碼確認'), 'newpass98');
  await user.tab();

  expect(screen.getByText('兩次輸入的密碼不一致')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '完成' })).toBeDisabled();
  expect(reset).not.toHaveBeenCalled();
});

it('AC-AUTH-12 授權過期時導回登入頁並提示已失效', async () => {
  const user = userEvent.setup();
  vi.spyOn(authService, 'resetPassword').mockRejectedValue(new ApiError(400, 'code_expired'));
  renderReset();

  await fillAndSubmit(user);

  expect(await screen.findByText('登入頁：error 驗證碼已失效，請重新申請')).toBeInTheDocument();
});

it('NFR-COM-08 網路錯誤時以一般用語提示並停在原頁', async () => {
  const user = userEvent.setup();
  vi.spyOn(authService, 'resetPassword').mockRejectedValue(new ApiError(0, 'network'));
  renderReset();

  await fillAndSubmit(user);

  expect(await screen.findByText('請檢查網路連線後再試一次')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: '設定新密碼' })).toBeInTheDocument();
});

it('按返回回到忘記密碼頁並帶入信箱（驗證碼已用掉，不回驗證碼頁）', async () => {
  const user = userEvent.setup();
  renderReset();

  await user.click(screen.getByRole('button', { name: '返回' }));

  expect(screen.getByText(`忘記密碼頁：${EMAIL}`)).toBeInTheDocument();
});

it('重新整理後沒有信箱時回到忘記密碼頁', () => {
  renderReset(null);

  expect(screen.getByText('忘記密碼頁：')).toBeInTheDocument();
});

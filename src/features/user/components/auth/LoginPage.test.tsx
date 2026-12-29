import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/apiError';
import { authService } from '@/lib/auth';
import { TEST_CAPTCHA_TOKEN, turnstileDouble } from '@/test/turnstileDouble';

import { startGoogleSignIn } from '@/features/user/googleSignIn';

import { AuthProvider } from './AuthProvider';
import { LoginPage } from './LoginPage';

vi.mock('@/features/user/googleSignIn', () => ({
  GOOGLE_FAILED_PARAM: 'google',
  GOOGLE_FAILED_VALUE: 'failed',
  startGoogleSignIn: vi.fn(),
}));

const USER = {
  id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
  email: 'ming@example.com',
  emailVerified: true,
  hasProfile: true,
  hasPassword: true,
  googleLinked: false,
};

beforeEach(() => {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(null);
});

afterEach(() => {
  vi.restoreAllMocks();
});

function renderLogin(initialEntry: string | { pathname: string; state: unknown } = '/login') {
  const router = createMemoryRouter(
    [
      { path: '/login', element: <LoginPage /> },
      { path: '/', element: <p>首頁內容</p> },
      { path: '/history', element: <p>歷史紀錄</p> },
      { path: '/register/profile', element: <p>建立角色頁</p> },
    ],
    { initialEntries: [initialEntry] },
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
}

async function submit(email: string, password: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('信箱'), email);
  await user.type(screen.getByLabelText('密碼'), password);
  await user.click(screen.getByRole('button', { name: '登入' }));
}

it('AC-AUTH-07 正確帳密登入後進入首頁', async () => {
  const login = vi.spyOn(authService, 'login').mockResolvedValue(USER);
  renderLogin();

  await submit(USER.email, 'abcd1234');

  expect(await screen.findByText('首頁內容')).toBeInTheDocument();
  expect(login).toHaveBeenCalledWith({
    email: USER.email,
    password: 'abcd1234',
    captchaToken: TEST_CAPTCHA_TOKEN,
  });
});

it('登入後回到原本要去的頁面', async () => {
  vi.spyOn(authService, 'login').mockResolvedValue(USER);
  renderLogin({ pathname: '/login', state: { from: { pathname: '/history' } } });

  await submit(USER.email, 'abcd1234');

  expect(await screen.findByText('歷史紀錄')).toBeInTheDocument();
});

it('AC-AUTH-12 從驗證碼頁導回時，上方 toast 顯示帶回來的提示', async () => {
  renderLogin({
    pathname: '/login',
    state: { notice: { message: '驗證碼已失效，請重新申請', tone: 'error' } },
  });

  expect(await screen.findByText('驗證碼已失效，請重新申請')).toBeInTheDocument();
});

it('FR-AUTH-03 信箱未驗證時提示到信箱驗證，並可重寄驗證信', async () => {
  vi.spyOn(authService, 'login').mockRejectedValue(new ApiError(403, 'email_not_verified'));
  const resend = vi.spyOn(authService, 'resendSignup').mockResolvedValue();
  renderLogin();

  await submit(USER.email, 'abcd1234');

  expect(await screen.findByText('請先到信箱完成驗證')).toBeInTheDocument();
  // 不是帳密錯誤：欄位不標紅、不顯示帳密錯誤
  expect(screen.queryByText('信箱或密碼錯誤，請再試一次')).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: '沒收到驗證信？' }));

  expect(resend).toHaveBeenCalledWith(USER.email, TEST_CAPTCHA_TOKEN);
  expect(await screen.findByText('驗證信已重寄')).toBeInTheDocument();
});

it('依設計稿提供「忘記密碼？」與「立即註冊」連結', async () => {
  renderLogin();

  expect(await screen.findByRole('link', { name: '忘記密碼？' })).toHaveAttribute(
    'href',
    '/forgot-password',
  );
  expect(screen.getByText('還沒有帳號？')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: '立即註冊' })).toHaveAttribute('href', '/register');
});

it('FR-AUTH-13 未建立角色的帳號登入後進入建立角色', async () => {
  vi.spyOn(authService, 'login').mockResolvedValue({
    ...USER,
    hasProfile: false,
    hasPassword: true,
    googleLinked: false,
  });
  renderLogin({ pathname: '/login', state: { from: { pathname: '/history' } } });

  await submit(USER.email, 'abcd1234');

  expect(await screen.findByText('建立角色頁')).toBeInTheDocument();
});

it.each([
  ['錯誤密碼', 'ming@example.com'],
  ['不存在的信箱', 'nobody@example.com'],
])('AC-AUTH-08 %s顯示「信箱或密碼錯誤，請再試一次」與失敗 toast', async (_case, email) => {
  vi.spyOn(authService, 'login').mockRejectedValue(new ApiError(401, 'invalid_credentials'));
  renderLogin();

  await submit(email, 'wrong1234');

  expect(await screen.findByText('信箱或密碼錯誤，請再試一次')).toBeInTheDocument();
  // 設計稿 23_Login_Error：上方 toast
  const toasts = screen.getAllByRole('alert');
  expect(toasts.some((toast) => toast.textContent?.includes('登入失敗，請檢查帳號密碼'))).toBe(
    true,
  );
  expect(screen.getByRole('button', { name: '登入' })).toBeEnabled();
});

it('AC-AUTH-09 帳號鎖定時以 toast 顯示「請 15 分鐘後再試」', async () => {
  vi.spyOn(authService, 'login').mockRejectedValue(new ApiError(429, 'account_locked'));
  renderLogin();

  await submit(USER.email, 'abcd1234');

  const toasts = await screen.findAllByRole('alert');
  expect(toasts.some((toast) => toast.textContent?.includes('請 15 分鐘後再試'))).toBe(true);
  expect(screen.queryByText('首頁內容')).not.toBeInTheDocument();
});

it('NFR-COM-08 網路錯誤時以一般用語說明，不顯示錯誤碼', async () => {
  vi.spyOn(authService, 'login').mockRejectedValue(new ApiError(0, 'network'));
  renderLogin();

  await submit(USER.email, 'abcd1234');

  expect(await screen.findByText('請檢查網路連線後再試一次')).toBeInTheDocument();
  expect(screen.queryByText(/network/)).not.toBeInTheDocument();
});

it('FR-AUTH-12 按「使用 Google 登入」導向後端的 Google 登入', async () => {
  const user = userEvent.setup();
  renderLogin();

  await user.click(await screen.findByRole('button', { name: '使用 Google 登入' }));

  expect(startGoogleSignIn).toHaveBeenCalledOnce();
  expect(screen.getByText('其他登入方式')).toBeInTheDocument();
});

it('AC-AUTH-26 Google 登入取消或失敗導回登入頁時顯示提示，且仍是未登入', async () => {
  renderLogin('/login?google=failed');

  expect(await screen.findByText('Google 登入失敗，請再試一次')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '登入' })).toBeInTheDocument();
});

// NFR-AUTH-07：登入與重寄驗證信要先通過機器人驗證（215-abuse-protection）
it('AC-AUTH-21 a failed bot check asks the visitor to verify again：還沒有驗證結果時不送出', async () => {
  turnstileDouble.mode = 'none';
  const login = vi.spyOn(authService, 'login').mockResolvedValue(USER);
  renderLogin();

  await submit(USER.email, 'abcd1234');

  expect(await screen.findByText('請重新完成驗證')).toBeInTheDocument();
  expect(login).not.toHaveBeenCalled();
  expect(turnstileDouble.resets).toContain('login');
});

it('AC-AUTH-21 a failed bot check asks the visitor to verify again：API 回 captcha_failed', async () => {
  vi.spyOn(authService, 'login').mockRejectedValue(new ApiError(400, 'captcha_failed'));
  renderLogin();

  await submit(USER.email, 'abcd1234');

  expect(await screen.findByText('請重新完成驗證')).toBeInTheDocument();
  expect(screen.queryByText('captcha_failed')).not.toBeInTheDocument();
  // 帳密沒有錯，欄位不標成帳密錯誤
  expect(screen.queryByText('信箱或密碼錯誤，請再試一次')).not.toBeInTheDocument();
  expect(turnstileDouble.resets).toContain('login');
});

it('AC-AUTH-21 a failed bot check asks the visitor to verify again：重寄驗證信沒通過', async () => {
  vi.spyOn(authService, 'login').mockRejectedValue(new ApiError(403, 'email_not_verified'));
  vi.spyOn(authService, 'resendSignup').mockRejectedValue(new ApiError(400, 'captcha_failed'));
  renderLogin();

  await submit(USER.email, 'abcd1234');
  await userEvent.click(await screen.findByRole('button', { name: '沒收到驗證信？' }));

  expect(await screen.findByText('請重新完成驗證')).toBeInTheDocument();
  expect(turnstileDouble.resets).toContain('resend_signup');
});

it('AC-AUTH-22 a passed bot check keeps the existing flow', async () => {
  const login = vi.spyOn(authService, 'login').mockResolvedValue(USER);
  renderLogin();

  await submit(USER.email, 'abcd1234');

  expect(await screen.findByText('首頁內容')).toBeInTheDocument();
  expect(login).toHaveBeenCalledWith(expect.objectContaining({ captchaToken: TEST_CAPTCHA_TOKEN }));
});

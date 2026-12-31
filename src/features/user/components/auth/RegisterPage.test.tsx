import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';

import { startGoogleSignIn } from '@/features/user/googleSignIn';
import { ApiError } from '@/lib/apiError';
import { authService } from '@/lib/auth';
import { TEST_CAPTCHA_TOKEN, turnstileDouble } from '@/test/turnstileDouble';

import { RegisterPage } from './RegisterPage';

vi.mock('@/features/user/googleSignIn', () => ({ startGoogleSignIn: vi.fn() }));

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
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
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

it('AC-AUTH-05 送出後表單收起，只留重寄按鈕與「已寄送驗證碼，請查看信箱」', async () => {
  const user = userEvent.setup();
  const signup = vi.spyOn(authService, 'signup').mockResolvedValue();
  const resend = vi.spyOn(authService, 'resendSignup').mockResolvedValue();
  renderRegister();

  await fillAndSubmit(user);

  expect(signup).toHaveBeenCalledWith({
    nickname: '阿明',
    email: 'ming@example.com',
    password: 'abcd1234',
    captchaToken: TEST_CAPTCHA_TOKEN,
  });
  expect(await screen.findByText('已寄送驗證碼，請查看信箱')).toBeInTheDocument();
  expect(screen.queryByLabelText('暱稱')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('信箱')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('密碼')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '下一步' })).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: '沒收到驗證信？' }));

  expect(resend).toHaveBeenCalledWith('ming@example.com', TEST_CAPTCHA_TOKEN);
  expect(await screen.findByText('驗證信已重寄')).toBeInTheDocument();
});

it('寄出後按「上一步」回到欄位都在的畫面，並保留暱稱與信箱', async () => {
  const user = userEvent.setup();
  vi.spyOn(authService, 'signup').mockResolvedValue();
  renderRegister();
  await fillAndSubmit(user);
  await screen.findByText('已寄送驗證碼，請查看信箱');

  await user.click(screen.getByRole('button', { name: '上一步' }));

  expect(screen.getByLabelText('暱稱')).toHaveValue('阿明');
  expect(screen.getByLabelText('信箱')).toHaveValue('ming@example.com');
  expect(screen.getByLabelText('密碼')).toHaveValue('');
  expect(screen.queryByText('已寄送驗證碼，請查看信箱')).not.toBeInTheDocument();
});

it('AC-AUTH-03 信箱已註冊時跳出提示窗，按「前往登入」回到登入頁', async () => {
  const user = userEvent.setup();
  vi.spyOn(authService, 'signup').mockRejectedValue(new ApiError(409, 'email_taken'));
  const router = renderRegister();

  await fillAndSubmit(user);

  const dialog = await screen.findByRole('dialog');
  expect(dialog).toHaveTextContent('此信箱已註冊');
  expect(dialog).toHaveTextContent('這個信箱已經建立過帳號，要直接登入嗎？');
  expect(screen.queryByText('已寄送驗證碼，請查看信箱')).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: '前往登入' }));

  expect(router.state.location.pathname).toBe('/login');
});

it('NFR-COM-08 其他錯誤以一般用語提示，不顯示錯誤碼', async () => {
  const user = userEvent.setup();
  vi.spyOn(authService, 'signup').mockRejectedValue(new ApiError(429, 'rate_limited'));
  renderRegister();

  await fillAndSubmit(user);

  expect(await screen.findByText('操作太頻繁，請稍後再試')).toBeInTheDocument();
  expect(screen.queryByText('已寄送驗證碼，請查看信箱')).not.toBeInTheDocument();
});

it('FR-AUTH-12 註冊第一步按「使用 Google 註冊」導向後端的 Google 登入流程', async () => {
  const user = userEvent.setup();
  renderRegister();

  await user.click(screen.getByRole('button', { name: '使用 Google 註冊' }));

  expect(startGoogleSignIn).toHaveBeenCalledOnce();
});

// NFR-AUTH-07：註冊第一步與重寄驗證信要先通過機器人驗證（215-abuse-protection）
it('AC-AUTH-21 a failed bot check asks the visitor to verify again：還沒有驗證結果時不送出', async () => {
  const user = userEvent.setup();
  turnstileDouble.mode = 'none';
  const signup = vi.spyOn(authService, 'signup').mockResolvedValue();
  renderRegister();

  await fillAndSubmit(user);

  expect(await screen.findByText('請重新完成驗證')).toBeInTheDocument();
  expect(signup).not.toHaveBeenCalled();
  expect(turnstileDouble.resets).toContain('signup');
});

it('AC-AUTH-21 a failed bot check asks the visitor to verify again：API 回 captcha_failed', async () => {
  const user = userEvent.setup();
  vi.spyOn(authService, 'signup').mockRejectedValue(new ApiError(400, 'captcha_failed'));
  renderRegister();

  await fillAndSubmit(user);

  expect(await screen.findByText('請重新完成驗證')).toBeInTheDocument();
  expect(screen.queryByText('已寄送驗證碼，請查看信箱')).not.toBeInTheDocument();
  expect(turnstileDouble.resets).toContain('signup');
});

it('AC-AUTH-21 a failed bot check asks the visitor to verify again：重寄驗證信沒通過', async () => {
  const user = userEvent.setup();
  vi.spyOn(authService, 'signup').mockResolvedValue();
  vi.spyOn(authService, 'resendSignup').mockRejectedValue(new ApiError(400, 'captcha_failed'));
  renderRegister();

  await fillAndSubmit(user);
  await user.click(await screen.findByRole('button', { name: '沒收到驗證信？' }));

  expect(await screen.findByText('請重新完成驗證')).toBeInTheDocument();
  expect(turnstileDouble.resets).toContain('resend_signup');
});

it('AC-AUTH-22 a passed bot check keeps the existing flow', async () => {
  const user = userEvent.setup();
  const signup = vi.spyOn(authService, 'signup').mockResolvedValue();
  renderRegister();

  await fillAndSubmit(user);

  expect(await screen.findByText('已寄送驗證碼，請查看信箱')).toBeInTheDocument();
  expect(signup).toHaveBeenCalledWith(
    expect.objectContaining({ captchaToken: TEST_CAPTCHA_TOKEN }),
  );
});

it('AC-AUTH-29 條款以彈窗開啟，關閉後已填的欄位還在', async () => {
  const user = userEvent.setup();
  renderRegister();
  await user.type(screen.getByLabelText('暱稱'), '阿明');
  await user.type(screen.getByLabelText('信箱'), 'ming@example.com');

  for (const [name, section] of [
    ['隱私權政策', '我們蒐集的資料'],
    ['服務條款', '運動安全'],
  ] as const) {
    await user.click(screen.getByRole('button', { name }));
    const dialog = screen.getByRole('dialog', { name });
    expect(await within(dialog).findByRole('heading', { name: section })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: '關閉' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  }

  expect(screen.getByLabelText('暱稱')).toHaveValue('阿明');
  expect(screen.getByLabelText('信箱')).toHaveValue('ming@example.com');
});

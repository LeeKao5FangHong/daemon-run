import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';

import { Providers } from '@/app/providers';
import { AuthGuard } from '@/features/user';
import { LoginPage } from '@/features/user/components/auth/LoginPage';
import { authService, type CurrentUser } from '@/lib/auth';
import { ApiError } from '@/lib/apiError';
import { dismissToast, getToast } from '@/lib/toastStore';
import type { Profile } from '@/types/api/account';

import { accountApi } from '../../accountApi';
import { userApi } from '../../api';
import { startGoogleReauthForDeletion } from '../../googleSignIn';

import { SettingsSections } from './SettingsSections';

const USER: CurrentUser = {
  id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
  email: 'ming@example.com',
  emailVerified: true,
  hasProfile: true,
  hasPassword: true,
  googleLinked: false,
};

const PROFILE: Profile = {
  id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
  email: 'ming@example.com',
  nickname: '阿明',
  gender: 'male',
  heightCm: 172,
  weightKg: 65,
  timezone: 'Asia/Taipei',
  unitSystem: 'metric',
  defaultActivityType: 'run',
  dailyGoalMinutes: null,
  weeklyGoalCount: 1,
  pendingDailyGoal: null,
  pendingWeeklyGoal: null,
  isFirstDailyGoal: true,
  isFirstWeeklyGoal: true,
  deletionRequestedAt: null,
};

vi.mock('../../googleSignIn', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  startGoogleReauthForDeletion: vi.fn(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  dismissToast();
});

function LoginStub() {
  const { state } = useLocation() as { state: { notice?: { message: string } } | null };
  return <p>登入頁：{state?.notice?.message}</p>;
}

function renderPage() {
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      { path: '/profile', element: <SettingsSections /> },
      { path: '/login', element: <LoginStub /> },
    ],
    { initialEntries: ['/profile'] },
  );
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

// 真的 Providers（含登入失效就登出的處理）、AuthGuard 與登入頁
function renderWithGuard(initialPath = '/profile') {
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>首頁</p> },
      {
        element: <AuthGuard require="signedIn" />,
        children: [{ path: '/profile', element: <SettingsSections /> }],
      },
      {
        element: <AuthGuard require="signedOut" />,
        children: [{ path: '/login', element: <LoginPage /> }],
      },
    ],
    { initialEntries: [initialPath] },
  );
  render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  );
  return router;
}

// 展開帳號設定區塊
async function openAccount(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: '帳號設定' }, { timeout: 3000 }));
}

async function fillPasswords(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: '編輯密碼' }));
  await user.type(screen.getByLabelText('輸入目前密碼'), 'wrong123');
  await user.type(screen.getByLabelText('新密碼'), 'new12345');
  await user.type(screen.getByLabelText('確認新密碼'), 'new12345');
  await user.click(screen.getByRole('button', { name: '更新密碼' }));
}

it('AC-ACC-01 目前密碼錯誤時顯示錯誤，密碼不變', async () => {
  const user = userEvent.setup();
  const change = vi
    .spyOn(accountApi, 'changePassword')
    .mockRejectedValue(new ApiError(400, 'invalid_password'));
  renderPage();
  await openAccount(user);

  await fillPasswords(user);

  expect(change).toHaveBeenCalledTimes(1);
  await waitFor(() =>
    expect(screen.getByLabelText('輸入目前密碼')).toHaveAccessibleDescription(/目前密碼錯誤/),
  );
  // 其他欄位保留，可以直接改目前密碼再送出
  expect(screen.getByLabelText('新密碼')).toHaveValue('new12345');
});

it('FR-ACC-01 修改成功後清空表單', async () => {
  const user = userEvent.setup();
  vi.spyOn(accountApi, 'changePassword').mockResolvedValue();
  renderPage();
  await openAccount(user);

  await fillPasswords(user);

  await waitFor(() => expect(screen.getByLabelText('密碼')).toHaveValue(''));
  expect(screen.queryByLabelText('新密碼')).not.toBeInTheDocument();
});

it('AC-ACC-03 輸入密碼並確認刪除後自動登出，顯示帳號將於某月某日刪除', async () => {
  const user = userEvent.setup();
  // 後端申請刪除時清掉登入 Cookie，之後讀目前使用者是未登入
  let isSignedIn = true;
  vi.spyOn(authService, 'getCurrentUser').mockImplementation(() =>
    Promise.resolve(isSignedIn ? USER : null),
  );
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  const request = vi.spyOn(accountApi, 'requestDeletion').mockImplementation(() => {
    isSignedIn = false;
    return Promise.resolve({
      deletionRequestedAt: Date.parse('2026-12-11T16:30:00Z'),
      deletionScheduledAt: Date.parse('2027-01-10T16:30:00Z'),
    });
  });
  // 用真的 AuthGuard 與登入頁：登出狀態傳到 AuthGuard 前就進登入頁，會被導回首頁，提示消失
  const router = renderWithGuard();
  await openAccount(user);

  await user.click(await screen.findByRole('button', { name: '刪除帳號' }, { timeout: 3000 }));
  expect(screen.getByRole('dialog', { name: '確定要刪除帳號？' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '繼續' }));
  expect(
    await within(await screen.findByRole('dialog', { name: '請輸入密碼' })).findByLabelText('密碼'),
  ).toHaveFocus();
  await user.type(
    within(screen.getByRole('dialog', { name: '請輸入密碼' })).getByLabelText('密碼'),
    'pass1234',
  );
  await user.click(screen.getByRole('button', { name: '確認刪除' }));

  expect(request).toHaveBeenCalledWith('pass1234');
  expect(await screen.findByText('帳號將於 1 月 11 日刪除')).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/login');
});

it('NFR-ACC-01 刪除時密碼錯誤，對話框不關並顯示錯誤', async () => {
  const user = userEvent.setup();
  vi.spyOn(accountApi, 'requestDeletion').mockRejectedValue(new ApiError(400, 'invalid_password'));
  const router = renderPage();
  await openAccount(user);

  await user.click(await screen.findByRole('button', { name: '刪除帳號' }));
  await user.click(screen.getByRole('button', { name: '繼續' }));
  await user.type(
    await within(await screen.findByRole('dialog', { name: '請輸入密碼' })).findByLabelText('密碼'),
    'wrong123',
  );
  await user.keyboard('{Enter}');

  await waitFor(() =>
    expect(
      within(screen.getByRole('dialog', { name: '請輸入密碼' })).getByLabelText('密碼'),
    ).toHaveAccessibleDescription(/密碼錯誤/),
  );
  expect(screen.getByRole('dialog', { name: '請輸入密碼' })).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/profile');
});

it('按取消關閉刪除說明，不會刪除', async () => {
  const user = userEvent.setup();
  const request = vi.spyOn(accountApi, 'requestDeletion');
  renderPage();
  await openAccount(user);

  await user.click(await screen.findByRole('button', { name: '刪除帳號' }));
  await user.click(screen.getByRole('button', { name: '取消' }));

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(request).not.toHaveBeenCalled();
});

it('NFR-ACC-01 密碼錯誤時後端回 401，只顯示密碼錯誤，不會被登出', async () => {
  const user = userEvent.setup();
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(USER);
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  vi.spyOn(accountApi, 'changePassword').mockRejectedValue(new ApiError(401, 'invalid_password'));
  const router = renderWithGuard();
  await openAccount(user);

  await fillPasswords(user);

  await waitFor(() =>
    expect(screen.getByLabelText('輸入目前密碼')).toHaveAccessibleDescription(/目前密碼錯誤/),
  );
  expect(router.state.location.pathname).toBe('/profile');
});

it('沒按筆之前不能改密碼；改好後自動鎖回去', async () => {
  const user = userEvent.setup();
  vi.spyOn(accountApi, 'changePassword').mockResolvedValue();
  renderPage();
  await openAccount(user);

  expect(screen.getByLabelText('密碼')).toBeDisabled();
  expect(screen.queryByLabelText('新密碼')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '更新密碼' })).not.toBeInTheDocument();

  await fillPasswords(user);

  await waitFor(() => expect(screen.getByLabelText('密碼')).toBeDisabled());
  expect(screen.queryByLabelText('新密碼')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '編輯密碼' })).toHaveAttribute('aria-pressed', 'false');
});

it('AC-ACC-24 用 Google 建立且沒設過密碼的帳號：沒有「修改密碼」，Google 顯示「已連接」', async () => {
  const user = userEvent.setup();
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
    ...USER,
    hasPassword: false,
    googleLinked: true,
  });
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  renderWithGuard();
  await openAccount(user);

  expect(await screen.findByText('已連接')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '編輯密碼' })).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: '修改密碼' })).not.toBeInTheDocument();
});

it('FR-ACC-14 信箱密碼帳號沒連過 Google：有「修改密碼」，Google 顯示「尚未連接」', async () => {
  const user = userEvent.setup();
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(USER);
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  renderWithGuard();
  await openAccount(user);

  expect(await screen.findByText('尚未連接')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '編輯密碼' })).toBeInTheDocument();
});

const GOOGLE_ONLY_USER: CurrentUser = { ...USER, hasPassword: false, googleLinked: true };

it('AC-ACC-25 沒有密碼的帳號按刪除帳號：不問密碼，改請用 Google 確認', async () => {
  const user = userEvent.setup();
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(GOOGLE_ONLY_USER);
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  const request = vi.spyOn(accountApi, 'requestDeletion');
  renderWithGuard();
  await openAccount(user);

  await user.click(await screen.findByRole('button', { name: '刪除帳號' }, { timeout: 3000 }));
  await user.click(screen.getByRole('button', { name: '繼續' }));

  expect(await screen.findByRole('dialog', { name: '請用 Google 確認' })).toBeInTheDocument();
  expect(screen.queryByRole('dialog', { name: '請輸入密碼' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '用 Google 確認' }));

  expect(startGoogleReauthForDeletion).toHaveBeenCalledOnce();
  // 還沒回來確認前不會申請刪除
  expect(request).not.toHaveBeenCalled();
});

it('AC-ACC-25 Google 確認成功回到設定頁：自動申請刪除、登出並顯示刪除日期', async () => {
  let isSignedIn = true;
  vi.spyOn(authService, 'getCurrentUser').mockImplementation(() =>
    Promise.resolve(isSignedIn ? GOOGLE_ONLY_USER : null),
  );
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  const request = vi.spyOn(accountApi, 'requestDeletion').mockImplementation(() => {
    isSignedIn = false;
    return Promise.resolve({
      deletionRequestedAt: Date.parse('2026-12-11T16:30:00Z'),
      deletionScheduledAt: Date.parse('2027-01-10T16:30:00Z'),
    });
  });

  const router = renderWithGuard('/profile?reauth=delete');

  expect(await screen.findByText('帳號將於 1 月 11 日刪除')).toBeInTheDocument();
  expect(request).toHaveBeenCalledOnce();
  expect(request).toHaveBeenCalledWith(undefined);
  expect(router.state.location.pathname).toBe('/login');
});

it('AC-ACC-25 Google 確認取消或失敗：帳號不變，顯示提示', async () => {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(GOOGLE_ONLY_USER);
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  const request = vi.spyOn(accountApi, 'requestDeletion');

  const router = renderWithGuard('/profile?reauth=failed');

  await waitFor(() => expect(getToast()).toBe('Google 確認失敗，帳號沒有變更，請再試一次'));
  expect(request).not.toHaveBeenCalled();
  expect(router.state.location.pathname).toBe('/profile');
  expect(router.state.location.search).toBe('');
});

it('AC-ACC-25 回來時後端說已超過 5 分鐘：帳號不變，顯示提示', async () => {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(GOOGLE_ONLY_USER);
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  vi.spyOn(accountApi, 'requestDeletion').mockRejectedValue(new ApiError(403, 'reauth_required'));

  const router = renderWithGuard('/profile?reauth=delete');

  await waitFor(() => expect(getToast()).toBe('Google 確認失敗，帳號沒有變更，請再試一次'));
  expect(router.state.location.pathname).toBe('/profile');
});

it('AC-CONS-13 帳號設定可以重看隱私權政策與服務條款', async () => {
  const user = userEvent.setup();
  renderPage();
  await openAccount(user);

  for (const [name, section] of [
    ['隱私權政策', '我們蒐集的資料'],
    ['服務條款', '運動安全'],
  ] as const) {
    await user.click(screen.getByRole('button', { name }));
    const dialog = screen.getByRole('dialog', { name });
    expect(await within(dialog).findByRole('heading', { name: section })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: '關閉' }));
  }
});

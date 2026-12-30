import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';

import { authKeys } from '@/features/user/queryKeys';
import { ApiError } from '@/lib/apiError';
import { authService } from '@/lib/auth';
import { getBrowserTimeZone } from '@/lib/timezone';
import { currentVersion, type LegalDocument } from '@/types/legal';

import { AddToHomePrompt } from './AddToHomePrompt';
import { AuthGuard } from './AuthGuard';
import { AuthProvider } from './AuthProvider';
import { RegisterProfilePage } from './RegisterProfilePage';

const USER = {
  id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
  email: 'ming@example.com',
  emailVerified: true,
  hasProfile: false,
  hasPassword: true,
  googleLinked: false,
  pendingConsents: ['privacy', 'terms', 'location'] as LegalDocument[],
};

const PROFILE = {
  id: USER.id,
  email: USER.email,
  nickname: '阿明',
  gender: 'female',
  heightCm: 165,
  weightKg: 52,
  timezone: 'Asia/Taipei',
  unitSystem: 'metric',
  defaultActivityType: 'walk',
  dailyGoalMinutes: null,
  weeklyGoalCount: 1,
  pendingDailyGoal: null,
  pendingWeeklyGoal: null,
  isFirstDailyGoal: true,
  isFirstWeeklyGoal: true,
  deletionRequestedAt: null,
} as const;

afterEach(() => {
  vi.restoreAllMocks();
});

function renderPage(overrides: Partial<typeof USER> = {}) {
  const session = { ...USER, ...overrides };
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(session);
  const queryClient = new QueryClient();
  queryClient.setQueryData(authKeys.session(), session);
  const router = createMemoryRouter(
    [
      // 和真正的路由一樣，建立角色頁由 AuthGuard 守門：建立完成後它會自己把人導回首頁
      {
        element: <AuthGuard require="needsProfile" />,
        children: [{ path: '/register/profile', element: <RegisterProfilePage /> }],
      },
      {
        // 和 AppLayout 一樣把 AddToHomePrompt 放在版面上
        element: (
          <>
            <Outlet />
            <AddToHomePrompt />
          </>
        ),
        children: [{ path: '/', element: <p>首頁</p> }],
      },
    ],
    { initialEntries: ['/register/profile'] },
  );
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return { queryClient, router };
}

async function fillAndSubmit() {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: /^性別/ }));
  await user.click(screen.getByRole('button', { name: '女' }));
  await user.type(screen.getByLabelText('身高（cm）'), '165');
  await user.type(screen.getByLabelText('體重（kg）'), '52');
  await user.click(screen.getByRole('checkbox', { name: '我已閱讀並同意隱私權政策' }));
  await user.click(screen.getByRole('checkbox', { name: '我已閱讀並同意服務條款' }));
  await user.click(screen.getByRole('button', { name: '完成設定' }));
  return user;
}

it('顯示建立角色標題與第二步', () => {
  renderPage();

  expect(screen.getByRole('heading', { name: '建立角色' })).toBeInTheDocument();
  expect(screen.getAllByRole('listitem')[1]).toHaveAttribute('aria-current', 'step');
});

it('AC-AUTH-14、AC-AUTH-30 完成設定時送出同意的版本，進入首頁並跳出「加到主畫面」', async () => {
  const create = vi.spyOn(authService, 'createProfile').mockResolvedValue(PROFILE);
  const { queryClient } = renderPage();

  const user = await fillAndSubmit();

  expect(create).toHaveBeenCalledWith({
    gender: 'female',
    heightCm: 165,
    weightKg: 52,
    timezone: getBrowserTimeZone(),
    consents: [
      { document: 'privacy', version: currentVersion('privacy') },
      { document: 'terms', version: currentVersion('terms') },
    ],
  });
  expect(await screen.findByText('首頁')).toBeInTheDocument();
  expect(queryClient.getQueryData(authKeys.session())).toEqual({
    ...USER,
    hasProfile: true,
    hasPassword: true,
    googleLinked: false,
    // 定位資料說明在第一次使用 GPS 時才問
    pendingConsents: ['location'],
  });
  const dialog = screen.getByRole('dialog', { name: '加到主畫面' });
  expect(dialog).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: '知道了' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('NFR-COM-08 建立失敗時留在本頁並以一般用語說明', async () => {
  vi.spyOn(authService, 'createProfile').mockRejectedValue(new ApiError(500, 'unknown'));
  renderPage();

  await fillAndSubmit();

  expect(await screen.findByText('發生錯誤，請稍後再試')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: '建立角色' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '完成設定' })).toBeEnabled();
});

it('AC-CONS-03 按條款名稱以彈窗開啟內容，關閉後欄位與勾選都還在', async () => {
  const user = userEvent.setup();
  renderPage();
  await user.type(screen.getByLabelText('身高（cm）'), '165');
  await user.click(screen.getByRole('checkbox', { name: '我已閱讀並同意服務條款' }));

  await user.click(screen.getByRole('button', { name: '隱私權政策' }));
  const dialog = screen.getByRole('dialog', { name: '隱私權政策' });
  expect(
    await within(dialog).findByRole('heading', { name: '我們蒐集的資料' }),
  ).toBeInTheDocument();
  expect(within(dialog).getByText(`版本：${currentVersion('privacy')}`)).toBeInTheDocument();
  await user.click(within(dialog).getByRole('button', { name: '關閉' }));

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByLabelText('身高（cm）')).toHaveValue(165);
  expect(screen.getByRole('checkbox', { name: '我已閱讀並同意服務條款' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: '我已閱讀並同意隱私權政策' })).not.toBeChecked();
});

it('AC-AUTH-31 用 Google 註冊時也要勾選兩份條款', async () => {
  const user = userEvent.setup();
  renderPage({ hasPassword: false, googleLinked: true });
  await user.click(screen.getByRole('button', { name: /^性別/ }));
  await user.click(screen.getByRole('button', { name: '女' }));
  await user.type(screen.getByLabelText('身高（cm）'), '165');
  await user.type(screen.getByLabelText('體重（kg）'), '52');

  const checkboxes = screen.getAllByRole('checkbox');
  expect(checkboxes).toHaveLength(2);
  for (const checkbox of checkboxes) expect(checkbox).not.toBeChecked();
  expect(screen.getByRole('button', { name: '完成設定' })).toBeDisabled();
});

it('AC-CONS-10 條款已經改版時提示重新整理，留在本頁', async () => {
  vi.spyOn(authService, 'createProfile').mockRejectedValue(new ApiError(409, 'terms_outdated'));
  renderPage();
  await fillAndSubmit();
  expect(await screen.findByText('條款已更新，請重新整理後再看一次')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: '建立角色' })).toBeInTheDocument();
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';

import { authKeys } from '@/features/user/queryKeys';
import { ApiError } from '@/lib/apiError';
import { authService } from '@/lib/auth';
import { getBrowserTimeZone } from '@/lib/timezone';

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

function renderPage() {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(USER);
  const queryClient = new QueryClient();
  queryClient.setQueryData(authKeys.session(), USER);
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
  await user.click(screen.getByRole('button', { name: '完成設定' }));
  return user;
}

it('顯示建立角色標題與第二步', () => {
  renderPage();

  expect(screen.getByRole('heading', { name: '建立角色' })).toBeInTheDocument();
  expect(screen.getAllByRole('listitem')[1]).toHaveAttribute('aria-current', 'step');
});

it('AC-AUTH-14 完成設定後進入首頁並跳出「加到主畫面」', async () => {
  const create = vi.spyOn(authService, 'createProfile').mockResolvedValue(PROFILE);
  const { queryClient } = renderPage();

  const user = await fillAndSubmit();

  expect(create).toHaveBeenCalledWith({
    gender: 'female',
    heightCm: 165,
    weightKg: 52,
    timezone: getBrowserTimeZone(),
  });
  expect(await screen.findByText('首頁')).toBeInTheDocument();
  expect(queryClient.getQueryData(authKeys.session())).toEqual({
    ...USER,
    hasProfile: true,
    hasPassword: true,
    googleLinked: false,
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

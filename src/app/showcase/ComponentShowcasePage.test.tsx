import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, expect, it, vi } from 'vitest';

import { userApi, type Profile } from '@/features/user/api';
import { authService } from '@/lib/auth';
import { zhTW } from '@/locales/zh-TW';

import { Providers } from '../providers';
import { router } from '../router';

afterEach(() => {
  vi.restoreAllMocks();
});

it('從選單切換到元件展示頁，看得到各區塊', async () => {
  // 首頁要登入才看得到
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
    id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
    email: 'ming@example.com',
    emailVerified: true,
    hasProfile: true,
    hasPassword: true,
    googleLinked: false,
  });
  // 首頁要讀個人資料（暱稱、目標、時區）
  vi.spyOn(userApi, 'getProfile').mockResolvedValue({
    nickname: '阿明',
    timezone: 'Asia/Taipei',
    dailyGoalMinutes: null,
    weeklyGoalCount: 1,
    pendingDailyGoal: null,
    pendingWeeklyGoal: null,
    isFirstDailyGoal: true,
    isFirstWeeklyGoal: true,
  } as Profile);
  const memoryRouter = createMemoryRouter(router.routes);
  render(
    <Providers>
      <RouterProvider router={memoryRouter} />
    </Providers>,
  );

  await userEvent.click(await screen.findByRole('button', { name: zhTW.nav.openMenu }));
  const drawer = screen.getByRole('dialog', { name: zhTW.nav.menu });
  await userEvent.click(within(drawer).getByRole('link', { name: zhTW.nav.components }));

  for (const title of Object.values(zhTW.showcase.sections)) {
    expect(
      await screen.findByRole('heading', { name: title }, { timeout: 5000 }),
    ).toBeInTheDocument();
  }
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

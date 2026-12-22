import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import type { Profile } from '@/types/api/account';

import { accountApi } from '../../accountApi';
import { userApi } from '../../api';

import { PendingDeletionNotice } from './PendingDeletionNotice';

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
  // 申請後 30 天是 2027-01-10T16:30Z，台北時間 1 月 11 日
  deletionRequestedAt: Date.parse('2026-12-11T16:30:00Z'),
};

afterEach(() => {
  vi.restoreAllMocks();
});

function renderNotice(profile: Profile) {
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(profile);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <PendingDeletionNotice />
    </QueryClientProvider>,
  );
}

it('AC-ACC-04 待刪除期間登入並按取消刪除後帳號恢復', async () => {
  const user = userEvent.setup();
  const cancel = vi.spyOn(accountApi, 'cancelDeletion').mockResolvedValue();
  renderNotice(PROFILE);

  expect(await screen.findByText('帳號將於 1 月 11 日刪除')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '取消刪除' }));

  expect(cancel).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(screen.queryByText(/帳號將於/)).not.toBeInTheDocument());
});

it('不在待刪除期間時不顯示', async () => {
  renderNotice({ ...PROFILE, deletionRequestedAt: null });

  await waitFor(() => expect(userApi.getProfile).toHaveBeenCalled());
  expect(screen.queryByRole('button', { name: '取消刪除' })).not.toBeInTheDocument();
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import type { Profile } from '@/types/api/account';

import { accountApi } from '../accountApi';
import { authKeys, userKeys } from '../queryKeys';

import { useAccount } from './useAccount';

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
  deletionRequestedAt: 1_765_000_000_000,
};

afterEach(() => {
  vi.restoreAllMocks();
});

function setup() {
  const queryClient = new QueryClient();
  queryClient.setQueryData(authKeys.session(), { id: PROFILE.id });
  queryClient.setQueryData(userKeys.profile(), PROFILE);
  queryClient.setQueryData(['activities', 'list'], [{ id: 'a1' }]);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useAccount(), { wrapper });
  return { queryClient, result };
}

it('FR-ACC-01 修改密碼呼叫 changePassword', async () => {
  const change = vi.spyOn(accountApi, 'changePassword').mockResolvedValue();
  const { result } = setup();

  await act(() =>
    result.current.changePassword.mutateAsync({
      currentPassword: 'old12345',
      newPassword: 'new12345',
    }),
  );

  expect(change).toHaveBeenCalledWith({ currentPassword: 'old12345', newPassword: 'new12345' });
});

it('FR-ACC-02 申請刪除成功後清除登入狀態與其他快取', async () => {
  vi.spyOn(accountApi, 'requestDeletion').mockResolvedValue({
    deletionRequestedAt: 1_765_000_000_000,
    deletionScheduledAt: 1_767_592_000_000,
  });
  const { queryClient, result } = setup();

  await act(() => result.current.requestDeletion.mutateAsync('pass1234'));

  expect(queryClient.getQueryData(authKeys.session())).toBeNull();
  expect(queryClient.getQueryData(['activities', 'list'])).toBeUndefined();
});

it('FR-ACC-03 取消刪除後個人資料的待刪除時間清空', async () => {
  vi.spyOn(accountApi, 'cancelDeletion').mockResolvedValue();
  const { queryClient, result } = setup();

  await act(() => result.current.cancelDeletion.mutateAsync());

  expect(queryClient.getQueryData<Profile>(userKeys.profile())?.deletionRequestedAt).toBeNull();
});

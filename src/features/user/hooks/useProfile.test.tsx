import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import { userApi } from '../api';

import { useProfile } from './useProfile';

const PROFILE = {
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
} as const;

afterEach(() => {
  vi.restoreAllMocks();
});

function wrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

it('讀取個人資料', async () => {
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  const { result } = renderHook(() => useProfile(), { wrapper: wrapper() });

  await waitFor(() => expect(result.current.profile).toEqual(PROFILE));
  expect(result.current.isLoading).toBe(false);
});

it('NFR-PROF-01 儲存後不重新整理就能讀到新值', async () => {
  const getProfile = vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  const update = vi
    .spyOn(userApi, 'updateProfile')
    .mockResolvedValue({ ...PROFILE, nickname: '小明' });
  const { result } = renderHook(() => useProfile(), { wrapper: wrapper() });
  await waitFor(() => expect(result.current.profile).toBeDefined());

  await act(() => result.current.updateProfile({ nickname: '小明' }));

  expect(update).toHaveBeenCalledWith({ nickname: '小明' });
  await waitFor(() => expect(result.current.profile?.nickname).toBe('小明'));
  // 用回應寫入快取，不再讀一次
  expect(getProfile).toHaveBeenCalledOnce();
});

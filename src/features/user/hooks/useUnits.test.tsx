import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import { userApi } from '../api';

import { useProfile } from './useProfile';
import { useUnits } from './useUnits';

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
it('AC-PROF-04 unitSystem 改為 imperial 後 formatDistance(5000) 回傳 3.11 mi', async () => {
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  vi.spyOn(userApi, 'updateProfile').mockResolvedValue({ ...PROFILE, unitSystem: 'imperial' });
  const { result } = renderHook(() => ({ units: useUnits(), profile: useProfile() }), {
    wrapper: wrapper(),
  });
  await waitFor(() => expect(result.current.profile.profile).toBeDefined());
  expect(result.current.units.formatDistance(5000)).toEqual({ value: '5.00', unit: 'km' });

  await act(() => result.current.profile.updateProfile({ unitSystem: 'imperial' }));

  await waitFor(() =>
    expect(result.current.units.formatDistance(5000)).toEqual({ value: '3.11', unit: 'mi' }),
  );
});

it('NFR-COM-10 依使用者時區顯示時間', async () => {
  vi.spyOn(userApi, 'getProfile').mockResolvedValue({ ...PROFILE, timezone: 'UTC' });
  const { result } = renderHook(() => ({ units: useUnits(), profile: useProfile() }), {
    wrapper: wrapper(),
  });
  await waitFor(() => expect(result.current.profile.profile).toBeDefined());

  expect(result.current.units.formatDateTime(Date.UTC(2026, 11, 6, 16, 30))).toBe(
    '2026-12-06 16:30',
  );
});

it('個人資料還沒載入時用公制', () => {
  vi.spyOn(userApi, 'getProfile').mockReturnValue(new Promise(() => {}));
  const { result } = renderHook(() => useUnits(), { wrapper: wrapper() });

  expect(result.current.unitSystem).toBe('metric');
  expect(result.current.formatDistance(5000)).toEqual({ value: '5.00', unit: 'km' });
});

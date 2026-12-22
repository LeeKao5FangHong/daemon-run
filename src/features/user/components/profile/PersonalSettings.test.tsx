import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/apiError';
import { isDark } from '@/lib/theme';
import type { Profile } from '@/types/api/account';

import { userApi } from '../../api';
import { useUnits } from '../../hooks/useUnits';

import { PersonalSettings } from './PersonalSettings';

const PROFILE: Profile = {
  id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
  email: 'ming@example.com',
  nickname: '阿明',
  gender: 'male',
  heightCm: 172,
  weightKg: 70,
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
};

beforeEach(() => {
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
});

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

// 站上其他用 useUnits 顯示距離的畫面
function DistanceProbe() {
  const distance = useUnits().formatDistance(5000);
  return <p data-testid="distance">{distance?.unit}</p>;
}

function renderSettings() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <PersonalSettings />
      <DistanceProbe />
    </QueryClientProvider>,
  );
}

function mockUpdate() {
  return vi
    .spyOn(userApi, 'updateProfile')
    .mockImplementation((changes) => Promise.resolve({ ...PROFILE, ...changes }));
}

it('「深色模式」開關：打開後記在這個瀏覽器，重新載入頁面仍是開啟', async () => {
  const first = renderSettings();
  const night = () => screen.getByRole('switch', { name: '深色模式' });
  expect(night()).not.toBeChecked();

  await userEvent.click(night());
  expect(night()).toBeChecked();
  expect(localStorage.getItem('daemon-run:theme')).toBe('dark');
  expect(document.documentElement.dataset.theme).toBe('dark');

  first.unmount();
  renderSettings();
  expect(isDark()).toBe(true);
  expect(night()).toBeChecked();

  await userEvent.click(night());
  expect(night()).not.toBeChecked();
  expect(localStorage.getItem('daemon-run:theme')).toBe('light');
});

it('「運動時使用 GPS」開關：關掉後記在這個瀏覽器', async () => {
  renderSettings();
  const gps = () => screen.getByRole('switch', { name: '運動時使用 GPS' });
  expect(gps()).toBeChecked();

  await userEvent.click(gps());
  expect(gps()).not.toBeChecked();
  expect(localStorage.getItem('daemon-run:gps')).toBe('off');
});

it('瀏覽器封鎖定位時開關顯示為關，並說明如何開啟', async () => {
  const status = {
    state: 'denied',
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  };
  Object.defineProperty(navigator, 'permissions', {
    configurable: true,
    value: { query: () => Promise.resolve(status) },
  });
  renderSettings();

  expect(await screen.findByText(/定位已被瀏覽器封鎖/)).toBeInTheDocument();
  expect(screen.getByRole('switch', { name: '運動時使用 GPS' })).not.toBeChecked();
  Reflect.deleteProperty(navigator, 'permissions');
});

it('GPS 開著時「一律不／詢問」停用；關掉後可選，記在這個瀏覽器', async () => {
  renderSettings();
  const never = () => screen.getByRole('button', { name: '一律不' });
  expect(never()).toBeDisabled();

  await userEvent.click(screen.getByRole('switch', { name: '運動時使用 GPS' }));
  await userEvent.click(never());
  expect(never()).toHaveAttribute('aria-pressed', 'true');
  expect(localStorage.getItem('daemon-run:gps-never-ask')).toBe('true');
});

it('GPS 開關重新打開後，切換回到預設的「詢問」', async () => {
  renderSettings();
  const gps = () => screen.getByRole('switch', { name: '運動時使用 GPS' });

  await userEvent.click(gps());
  await userEvent.click(screen.getByRole('button', { name: '一律不' }));
  await userEvent.click(gps());
  await userEvent.click(gps());
  expect(screen.getByRole('button', { name: '詢問' })).toHaveAttribute('aria-pressed', 'true');
});

it('AC-PROF-04 切換為英制後只更新 unitSystem，距離改顯示 mi', async () => {
  const update = mockUpdate();
  renderSettings();

  await waitFor(() => expect(screen.getByTestId('distance')).toHaveTextContent(/km/));
  await userEvent.click(await screen.findByRole('radio', { name: '英制' }));

  expect(update).toHaveBeenCalledWith({ unitSystem: 'imperial' });
  await waitFor(() => expect(screen.getByTestId('distance')).toHaveTextContent(/mi/));
  expect(screen.getByRole('radio', { name: '英制' })).toBeChecked();
});

it('FR-PROF-05 預設活動類型改為跑步並儲存', async () => {
  const update = mockUpdate();
  renderSettings();

  expect(await screen.findByRole('radio', { name: '健走' })).toBeChecked();
  await userEvent.click(screen.getByRole('radio', { name: '跑步' }));

  expect(update).toHaveBeenCalledWith({ defaultActivityType: 'run' });
  await waitFor(() => expect(screen.getByRole('radio', { name: '跑步' })).toBeChecked());
});

it('NFR-COM-08 儲存失敗時提示，選項回到原本的值', async () => {
  vi.spyOn(userApi, 'updateProfile').mockRejectedValue(new ApiError(500, 'unknown'));
  renderSettings();

  await userEvent.click(await screen.findByRole('radio', { name: '英制' }));

  expect(await screen.findByText('儲存失敗，請稍後再試')).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: '公制' })).toBeChecked();
});

it('NFR-COM-08 載入失敗顯示重試按鈕，按下後重新讀取', async () => {
  const getProfile = vi
    .spyOn(userApi, 'getProfile')
    .mockRejectedValueOnce(new ApiError(0, 'network'))
    .mockResolvedValue(PROFILE);
  renderSettings();

  await userEvent.click(await screen.findByRole('button', { name: '重試' }));

  expect(await screen.findByRole('radio', { name: '公制' })).toBeChecked();
  expect(getProfile).toHaveBeenCalledTimes(2);
});

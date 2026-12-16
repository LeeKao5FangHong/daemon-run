import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/apiError';
import type { Profile } from '@/types/api/account';

import { userApi } from '../../api';
import { useUnits } from '../../hooks/useUnits';

import { PreferencesPage } from './PreferencesPage';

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
  deletionRequestedAt: null,
};

afterEach(() => {
  vi.restoreAllMocks();
});

// 站上其他用 useUnits 顯示距離的畫面
function DistanceProbe() {
  const distance = useUnits().formatDistance(5000);
  return <p data-testid="distance">{distance?.unit}</p>;
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <PreferencesPage />
        <DistanceProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function mockUpdate() {
  return vi
    .spyOn(userApi, 'updateProfile')
    .mockImplementation((changes) => Promise.resolve({ ...PROFILE, ...changes }));
}

it('AC-PROF-04 切換為英制後只更新 unitSystem，距離改顯示 mi', async () => {
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  const update = mockUpdate();
  renderPage();

  await waitFor(() => expect(screen.getByTestId('distance')).toHaveTextContent(/km/));
  await userEvent.click(await screen.findByRole('radio', { name: '英制' }));

  expect(update).toHaveBeenCalledWith({ unitSystem: 'imperial' });
  await waitFor(() => expect(screen.getByTestId('distance')).toHaveTextContent(/mi/));
  expect(screen.getByRole('radio', { name: '英制' })).toBeChecked();
});

it('FR-PROF-05 預設活動類型改為跑步並儲存', async () => {
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  const update = mockUpdate();
  renderPage();

  await userEvent.click(await screen.findByRole('radio', { name: '跑步' }));

  expect(update).toHaveBeenCalledWith({ defaultActivityType: 'run' });
  await waitFor(() => expect(screen.getByRole('radio', { name: '跑步' })).toBeChecked());
});

it('NFR-COM-08 儲存失敗時提示，選項回到原本的值', async () => {
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  vi.spyOn(userApi, 'updateProfile').mockRejectedValue(new ApiError(500, 'unknown'));
  renderPage();

  await userEvent.click(await screen.findByRole('radio', { name: '英制' }));

  expect(await screen.findByText('儲存失敗，請稍後再試')).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: '公制' })).toBeChecked();
});

it('NFR-COM-08 載入失敗顯示重試按鈕，按下後重新讀取', async () => {
  const getProfile = vi
    .spyOn(userApi, 'getProfile')
    .mockRejectedValueOnce(new ApiError(0, 'network'))
    .mockResolvedValue(PROFILE);
  renderPage();

  await userEvent.click(await screen.findByRole('button', { name: '重試' }));

  expect(await screen.findByRole('radio', { name: '公制' })).toBeChecked();
  expect(getProfile).toHaveBeenCalledTimes(2);
});

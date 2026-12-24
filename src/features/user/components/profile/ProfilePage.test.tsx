import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/apiError';
import type { Profile } from '@/types/api/account';

import { notifyApi } from '@/features/notify/api';

import { userApi } from '../../api';

import { ProfilePage } from './ProfilePage';

const PROFILE: Profile = {
  id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
  email: 'ming@example.com',
  nickname: '阿明',
  gender: 'male',
  heightCm: 172,
  weightKg: 70,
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

afterEach(() => {
  vi.restoreAllMocks();
});

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function mockUpdate() {
  return vi
    .spyOn(userApi, 'updateProfile')
    .mockImplementation((changes) => Promise.resolve({ ...PROFILE, ...changes }));
}

// 欄位預設鎖住：展開個人資料，按筆才能改
async function startEditing() {
  await userEvent.click(screen.getByRole('button', { name: '個人資料' }));
  await userEvent.click(screen.getByRole('button', { name: '編輯個人資料' }));
}

async function replaceValue(label: string, value: string) {
  const user = userEvent.setup();
  const input = await screen.findByLabelText(label);
  await user.clear(input);
  await user.type(input, value);
  await user.tab();
}

it('AC-PROF-03 體重輸入 0 或 500、或身高輸入 300 時顯示範圍錯誤且無法儲存', async () => {
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  const update = mockUpdate();
  renderPage();
  await startEditing();

  for (const weight of ['0', '500']) {
    await replaceValue('體重（kg）', weight);
    expect(screen.getByText('請輸入 20–200 kg')).toBeInTheDocument();
    expect(screen.getByLabelText('體重（kg）')).toHaveAccessibleDescription(/請輸入 20–200 kg/);
    expect(screen.getByRole('button', { name: '儲存' })).toBeDisabled();
  }

  await replaceValue('體重（kg）', '65');
  await replaceValue('身高（cm）', '300');
  expect(screen.getByText('請輸入 100–250 cm')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '儲存' })).toBeDisabled();

  await userEvent.click(screen.getByRole('button', { name: '儲存' }));
  expect(update).not.toHaveBeenCalled();
});

it('預設鎖住且沒有儲存按鈕，按筆才能改；沒有改動時不能儲存', async () => {
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  renderPage();

  const nickname = await screen.findByLabelText('暱稱');
  expect(nickname).toHaveValue('阿明');
  expect(nickname).toBeDisabled();
  expect(screen.queryByRole('button', { name: '儲存' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '編輯個人資料' })).not.toBeInTheDocument();

  await startEditing();

  expect(screen.getByLabelText('暱稱')).toBeEnabled();
  expect(screen.getByRole('button', { name: '儲存' })).toBeDisabled();
});

it('再按一次筆取消編輯，沒存的輸入丟掉', async () => {
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  renderPage();
  await screen.findByLabelText('暱稱');
  await startEditing();
  await replaceValue('暱稱', '小明');

  await userEvent.click(screen.getByRole('button', { name: '編輯個人資料' }));

  expect(screen.getByLabelText('暱稱')).toHaveValue('阿明');
  expect(screen.getByLabelText('暱稱')).toBeDisabled();
});

it('AC-PROF-01 暱稱改為「小明」並儲存後個人資料頁立即顯示，重新讀取後仍為「小明」', async () => {
  const getProfile = vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  const update = mockUpdate();
  const { unmount } = renderPage();
  await screen.findByLabelText('暱稱');
  await startEditing();

  await replaceValue('暱稱', '小明');
  await userEvent.click(screen.getByRole('button', { name: '儲存' }));

  expect(update).toHaveBeenCalledWith({ nickname: '小明' });
  await waitFor(() => expect(screen.getByLabelText('暱稱')).toHaveValue('小明'));
  // 存好後鎖回去，儲存按鈕消失
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: '儲存' })).not.toBeInTheDocument(),
  );
  expect(screen.getByLabelText('暱稱')).toBeDisabled();

  // 重新整理：清掉快取，從 API 重新讀取
  unmount();
  getProfile.mockResolvedValue({ ...PROFILE, nickname: '小明' });
  renderPage();
  expect(await screen.findByLabelText('暱稱')).toHaveValue('小明');
});

it('AC-PROF-02 體重改為 65 kg 只更新個人資料，不重算舊紀錄', async () => {
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  const update = mockUpdate();
  const fetchSpy = vi.spyOn(globalThis, 'fetch');
  renderPage();
  await screen.findByLabelText('暱稱');
  await startEditing();

  await replaceValue('體重（kg）', '65');
  await userEvent.click(screen.getByRole('button', { name: '儲存' }));

  // 只送體重；沒有呼叫其他 API（例如重算紀錄的熱量）
  await waitFor(() => expect(update).toHaveBeenCalledWith({ weightKg: 65 }));
  expect(update).toHaveBeenCalledTimes(1);
  expect(fetchSpy).not.toHaveBeenCalled();
});

it('FR-PROF-03 選擇 America/New_York 並儲存後送出該時區', async () => {
  const user = userEvent.setup();
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  const update = mockUpdate();
  renderPage();
  await screen.findByLabelText('暱稱');
  await startEditing();

  await user.click(screen.getByRole('button', { name: /^時區/ }));
  await user.click(screen.getByRole('button', { name: 'America/New_York' }));
  await user.click(screen.getByRole('button', { name: '儲存' }));

  expect(update).toHaveBeenCalledWith({ timezone: 'America/New_York' });
});

it('NFR-COM-08 載入失敗顯示重試按鈕，按下後重新讀取', async () => {
  const getProfile = vi
    .spyOn(userApi, 'getProfile')
    .mockRejectedValueOnce(new ApiError(0, 'network'))
    .mockResolvedValue(PROFILE);
  renderPage();

  await userEvent.click(await screen.findByRole('button', { name: '重試' }));

  expect(await screen.findByLabelText('暱稱')).toHaveValue('阿明');
  expect(getProfile).toHaveBeenCalledTimes(2);
});

it('NFR-COM-08 儲存失敗時提示，輸入的值保留', async () => {
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  vi.spyOn(userApi, 'updateProfile').mockRejectedValue(new ApiError(500, 'unknown'));
  renderPage();
  await screen.findByLabelText('暱稱');
  await startEditing();

  await replaceValue('暱稱', '小明');
  await userEvent.click(screen.getByRole('button', { name: '儲存' }));

  expect(await screen.findByText('儲存失敗，請稍後再試')).toBeInTheDocument();
  expect(screen.getByLabelText('暱稱')).toHaveValue('小明');
});

it('設定頁可以展開通知設定區塊', async () => {
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  const getPrefs = vi
    .spyOn(notifyApi, 'getPrefs')
    .mockResolvedValue({ typePrefs: {}, quietStart: null, quietEnd: null, workoutReminders: [] });
  renderPage();

  expect(screen.getByRole('heading', { level: 1, name: '設定' })).toBeInTheDocument();
  // 展開前不讀通知設定
  expect(getPrefs).not.toHaveBeenCalled();

  const toggle = screen.getByRole('button', { name: '通知設定' });
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await userEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-expanded', 'true');

  expect(await screen.findByRole('heading', { name: '每週摘要' })).toBeInTheDocument();
});

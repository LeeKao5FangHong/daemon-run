import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/apiError';
import type { Profile } from '@/types/api/account';

import { userApi } from '../../api';

import { GoalSettings } from './GoalSettings';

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
  deletionRequestedAt: null,
};

afterEach(() => {
  vi.restoreAllMocks();
});

function renderGoal(profile: Profile) {
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(profile);
  const update = vi
    .spyOn(userApi, 'updateProfile')
    .mockImplementation((changes) => Promise.resolve({ ...profile, ...changes }));
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <GoalSettings />
    </QueryClientProvider>,
  );
  return update;
}

const field = () => screen.findByLabelText('每日運動目標', { selector: 'input' });
const openEditor = async () =>
  userEvent.click(await screen.findByRole('button', { name: '編輯每日運動目標' }));
const dialog = () => within(screen.getByRole('dialog'));

it('欄位平時鎖住，顯示已儲存的目標', async () => {
  renderGoal({ ...PROFILE, dailyGoalMinutes: 30 });
  const input = await field();
  expect(input).toBeDisabled();
  expect(input).toHaveValue('30 分鐘');
});

// AC-PROF-06：新註冊的使用者看到「未設定」，設定 30 分鐘並儲存後顯示 30 分鐘
it('AC-PROF-06 未設定時顯示「未設定」，設定 30 分鐘並儲存後欄位顯示 30 分鐘', async () => {
  const update = renderGoal(PROFILE);
  expect(await field()).toHaveValue('未設定');

  await openEditor();
  expect(dialog().getByRole('button', { name: '儲存目標' })).toBeDisabled();
  await userEvent.click(dialog().getByRole('button', { name: '30 分' }));
  await userEvent.click(dialog().getByRole('button', { name: '儲存目標' }));

  expect(update).toHaveBeenCalledWith({ dailyGoalMinutes: 30 });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(await field()).toHaveValue('30 分鐘');
});

// AC-PROF-05：每日目標 30 分鐘，改為 45 分鐘並儲存
it('30 分鐘改為 45 分鐘並儲存', async () => {
  const update = renderGoal({ ...PROFILE, dailyGoalMinutes: 30 });
  await field();
  await openEditor();
  for (let i = 0; i < 3; i++) {
    await userEvent.click(dialog().getByRole('button', { name: '增加 5 分鐘' }));
  }
  await userEvent.click(dialog().getByRole('button', { name: '儲存目標' }));

  expect(update).toHaveBeenCalledWith({ dailyGoalMinutes: 45 });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(await field()).toHaveValue('45 分鐘');
});

it('取消目標並儲存會送出 null，欄位回到未設定', async () => {
  const update = renderGoal({ ...PROFILE, dailyGoalMinutes: 30 });
  await field();
  await openEditor();
  await userEvent.click(dialog().getByRole('button', { name: '取消目標' }));
  await userEvent.click(dialog().getByRole('button', { name: '儲存目標' }));

  expect(update).toHaveBeenCalledWith({ dailyGoalMinutes: null });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(await field()).toHaveValue('未設定');
});

it('關閉面板不儲存，欄位維持原本的數字', async () => {
  const update = renderGoal({ ...PROFILE, dailyGoalMinutes: 30 });
  await field();
  await openEditor();
  await userEvent.click(dialog().getByRole('button', { name: '60 分' }));
  await userEvent.click(dialog().getByRole('button', { name: '關閉' }));

  expect(update).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(await field()).toHaveValue('30 分鐘');
});

it('儲存失敗時顯示錯誤，視窗與調整的值留著', async () => {
  const update = renderGoal(PROFILE);
  update.mockRejectedValue(new ApiError(500, 'unknown'));
  await field();
  await openEditor();
  await userEvent.click(dialog().getByRole('button', { name: '60 分' }));
  await userEvent.click(dialog().getByRole('button', { name: '儲存目標' }));

  expect(await screen.findByText('儲存失敗，請稍後再試')).toBeInTheDocument();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(dialog().getByText('60', { selector: 'output' })).toBeInTheDocument();
});

const weeklyField = () => screen.findByLabelText('每週目標', { selector: 'input' });

it('AC-PROF-07 新使用者的每週目標顯示 1 天', async () => {
  renderGoal(PROFILE);
  const input = await weeklyField();
  expect(input).toBeDisabled();
  expect(input).toHaveValue('1 天');
});

it('AC-PROF-08 第一次把每週目標改為 3 天，儲存後立即顯示 3 天，只送出每週目標', async () => {
  const update = renderGoal(PROFILE);
  await openEditor();
  await userEvent.click(dialog().getByRole('radio', { name: '3 天' }));
  await userEvent.click(dialog().getByRole('button', { name: '儲存目標' }));

  expect(update).toHaveBeenCalledWith({ weeklyGoalCount: 3 });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(await weeklyField()).toHaveValue('3 天');
});

it('AC-PROF-09 每週目標有待生效的修改時，顯示目前的 3 天與「下週起改為 5 天」', async () => {
  renderGoal({
    ...PROFILE,
    weeklyGoalCount: 3,
    pendingWeeklyGoal: { count: 5, effectiveFrom: '2026-12-21' },
  });
  expect(await weeklyField()).toHaveValue('3 天');
  expect(await weeklyField()).toHaveAccessibleDescription('下週起改為 5 天');
});

it('AC-PROF-05 每日目標改為 45 分鐘後，顯示目前的 30 分鐘與「明天起改為 45 分鐘」', async () => {
  const update = renderGoal({ ...PROFILE, dailyGoalMinutes: 30 });
  update.mockResolvedValue({
    ...PROFILE,
    dailyGoalMinutes: 30,
    pendingDailyGoal: { minutes: 45, effectiveFrom: '2026-12-19' },
  });
  await openEditor();
  for (let i = 0; i < 3; i++) {
    await userEvent.click(dialog().getByRole('button', { name: '增加 5 分鐘' }));
  }
  await userEvent.click(dialog().getByRole('button', { name: '儲存目標' }));

  expect(update).toHaveBeenCalledWith({ dailyGoalMinutes: 45 });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(await field()).toHaveValue('30 分鐘');
  expect(await field()).toHaveAccessibleDescription('明天起改為 45 分鐘');
});

it('AC-PROF-10 待生效的取消顯示「明天起取消」', async () => {
  renderGoal({
    ...PROFILE,
    dailyGoalMinutes: 30,
    pendingDailyGoal: { minutes: null, effectiveFrom: '2026-12-19' },
  });
  expect(await field()).toHaveValue('30 分鐘');
  expect(await field()).toHaveAccessibleDescription('明天起取消');
});

it('AC-PROF-11 已有待生效的 45 分鐘：視窗從 45 開始，改為 60 後顯示「明天起改為 60 分鐘」', async () => {
  const pending45 = {
    ...PROFILE,
    dailyGoalMinutes: 30,
    pendingDailyGoal: { minutes: 45, effectiveFrom: '2026-12-19' },
  };
  const update = renderGoal(pending45);
  update.mockResolvedValue({
    ...pending45,
    pendingDailyGoal: { minutes: 60, effectiveFrom: '2026-12-19' },
  });
  await openEditor();
  expect(dialog().getByText('45', { selector: 'output' })).toBeInTheDocument();
  for (let i = 0; i < 3; i++) {
    await userEvent.click(dialog().getByRole('button', { name: '增加 5 分鐘' }));
  }
  await userEvent.click(dialog().getByRole('button', { name: '儲存目標' }));

  expect(update).toHaveBeenCalledWith({ dailyGoalMinutes: 60 });
  expect(await screen.findByText('明天起改為 60 分鐘')).toBeInTheDocument();
});

it('AC-PROF-12 取消後重新設定 20 分鐘待生效：顯示未設定與「明天起改為 20 分鐘」', async () => {
  renderGoal({ ...PROFILE, pendingDailyGoal: { minutes: 20, effectiveFrom: '2026-12-19' } });
  expect(await field()).toHaveValue('未設定');
  expect(await field()).toHaveAccessibleDescription('明天起改為 20 分鐘');
});

it('可以從每週目標旁的鉛筆開啟同一個視窗', async () => {
  renderGoal(PROFILE);
  await userEvent.click(await screen.findByRole('button', { name: '編輯每週目標' }));
  expect(dialog().getByRole('group', { name: '每週目標' })).toBeInTheDocument();
});

it('NFR-COM-06 只用鍵盤：Tab 到「編輯每週目標」按 Enter 開視窗，方向鍵選天數後儲存', async () => {
  const update = renderGoal(PROFILE);
  await weeklyField();
  const edit = screen.getByRole('button', { name: '編輯每週目標' });
  while (document.activeElement !== edit) await userEvent.tab();
  await userEvent.keyboard('{Enter}');

  const selected = dialog().getByRole('radio', { name: '1 天' });
  selected.focus();
  await userEvent.keyboard('{ArrowRight}{ArrowRight}');
  expect(dialog().getByRole('radio', { name: '3 天' })).toBeChecked();
  dialog().getByRole('button', { name: '儲存目標' }).focus();
  await userEvent.keyboard('{Enter}');

  expect(update).toHaveBeenCalledWith({ weeklyGoalCount: 3 });
});

it('儲存中不能再改每日或每週目標', async () => {
  const update = renderGoal(PROFILE);
  update.mockReturnValue(new Promise(() => {}));
  await openEditor();
  await userEvent.click(dialog().getByRole('radio', { name: '3 天' }));
  await userEvent.click(dialog().getByRole('button', { name: '儲存目標' }));

  for (const radio of dialog().getAllByRole('radio')) expect(radio).toBeDisabled();
  expect(dialog().getByRole('button', { name: '30 分' })).toBeDisabled();
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/apiError';
import { clearSeenTours, getTour, markTourSeen, setTour, setTourAutoStart } from '@/lib/tourStore';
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
  isFirstDailyGoal: true,
  isFirstWeeklyGoal: true,
  deletionRequestedAt: null,
};

// 設定過的帳號：之後的修改都要等下一個週期
const SET_BEFORE = { isFirstDailyGoal: false, isFirstWeeklyGoal: false };

afterEach(() => {
  setTour(null);
  setTourAutoStart(false);
  clearSeenTours();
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
const weeklyField = () => screen.findByLabelText('每週目標', { selector: 'input' });
const openEditor = async () =>
  userEvent.click(await screen.findByRole('button', { name: '編輯每日運動目標' }));
const openWeekly = async () =>
  userEvent.click(await screen.findByRole('button', { name: '編輯每週目標' }));
const dialog = () => within(screen.getByRole('dialog'));
// 按「儲存目標」後要在確認框再按「確定設定」才會儲存
const saveGoal = async () => {
  await userEvent.click(dialog().getByRole('button', { name: '儲存目標' }));
  await userEvent.click(screen.getByRole('button', { name: '確定設定', hidden: true }));
};
const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

it('欄位平時鎖住，顯示已儲存的目標', async () => {
  renderGoal({ ...PROFILE, dailyGoalMinutes: 30 });
  const input = await field();
  expect(input).toBeDisabled();
  expect(input).toHaveValue('30 分鐘');
});

it('AC-PROF-06 未設定時顯示「未設定」，設定 30 分鐘並儲存後欄位顯示 30 分鐘', async () => {
  const update = renderGoal(PROFILE);
  expect(await field()).toHaveValue('未設定');

  await openEditor();
  expect(dialog().getByRole('button', { name: '儲存目標' })).toBeDisabled();
  // 第一次設定：說明與確認框都寫立即生效
  expect(dialog().getByText('初次設定時立即生效')).toBeInTheDocument();
  await userEvent.click(dialog().getByRole('button', { name: '30 分' }));
  await userEvent.click(dialog().getByRole('button', { name: '儲存目標' }));
  expect(screen.getByText('立即生效')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: '確定設定', hidden: true }));

  expect(update).toHaveBeenCalledWith({ dailyGoalMinutes: 30 });
  await closed();
  expect(await field()).toHaveValue('30 分鐘');
});

it('AC-PROF-05 每日目標改為 45 分鐘後，欄位仍是 30 分鐘，下方寫「明日 00:00 起改為「45 分鐘」」', async () => {
  const update = renderGoal({ ...PROFILE, ...SET_BEFORE, dailyGoalMinutes: 30 });
  update.mockResolvedValue({
    ...PROFILE,
    ...SET_BEFORE,
    dailyGoalMinutes: 30,
    pendingDailyGoal: { minutes: 45, effectiveFrom: '2026-12-19' },
  });
  await openEditor();
  expect(dialog().getByText('每次設定皆為隔日 00:00 生效')).toBeInTheDocument();
  for (let i = 0; i < 3; i++) {
    await userEvent.click(dialog().getByRole('button', { name: '增加 5 分鐘' }));
  }
  await userEvent.click(dialog().getByRole('button', { name: '儲存目標' }));
  expect(screen.getByText('明日 00:00 起生效')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: '確定設定', hidden: true }));

  expect(update).toHaveBeenCalledWith({ dailyGoalMinutes: 45 });
  await closed();
  expect(await field()).toHaveValue('30 分鐘');
  expect(await field()).toHaveAccessibleDescription('明日 00:00 起改為「45 分鐘」');
  expect(screen.getByText('45 分鐘').tagName).toBe('STRONG');
  // 欄位旁寫目前的目標用到生效日前一天 23:59
  expect(screen.getByText('本次目標只到 12/18 23:59')).toBeInTheDocument();
});

it('取消目標並儲存會送出 null', async () => {
  const update = renderGoal({ ...PROFILE, ...SET_BEFORE, dailyGoalMinutes: 30 });
  await openEditor();
  await userEvent.click(dialog().getByRole('button', { name: '取消目標' }));
  await saveGoal();

  expect(update).toHaveBeenCalledWith({ dailyGoalMinutes: null });
  await closed();
});

it('AC-PROF-10 待生效的取消顯示目前的 30 分鐘與「明日 00:00 起改為「未設定」」', async () => {
  renderGoal({
    ...PROFILE,
    ...SET_BEFORE,
    dailyGoalMinutes: 30,
    pendingDailyGoal: { minutes: null, effectiveFrom: '2026-12-19' },
  });
  expect(await field()).toHaveValue('30 分鐘');
  expect(await field()).toHaveAccessibleDescription('明日 00:00 起改為「未設定」');
});

it('AC-PROF-11 已有待生效的 45 分鐘：面板從 45 開始，改為 60 後顯示新的待生效值', async () => {
  const pending45 = {
    ...PROFILE,
    ...SET_BEFORE,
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
  await saveGoal();

  expect(update).toHaveBeenCalledWith({ dailyGoalMinutes: 60 });
  await closed();
  expect(await field()).toHaveAccessibleDescription('明日 00:00 起改為「60 分鐘」');
});

it('AC-PROF-12 取消後重新設定 20 分鐘待生效：顯示未設定與「明日 00:00 起改為「20 分鐘」」', async () => {
  renderGoal({
    ...PROFILE,
    ...SET_BEFORE,
    pendingDailyGoal: { minutes: 20, effectiveFrom: '2026-12-19' },
  });
  expect(await field()).toHaveValue('未設定');
  expect(await field()).toHaveAccessibleDescription('明日 00:00 起改為「20 分鐘」');
});

it('關閉面板不儲存，欄位維持原本的數字', async () => {
  const update = renderGoal({ ...PROFILE, dailyGoalMinutes: 30 });
  await openEditor();
  await userEvent.click(dialog().getByRole('button', { name: '60 分' }));
  await userEvent.click(dialog().getByRole('button', { name: '關閉' }));

  expect(update).not.toHaveBeenCalled();
  await closed();
  expect(await field()).toHaveValue('30 分鐘');
});

it('按「儲存目標」會先跳確認框，按「再想想」不儲存', async () => {
  const update = renderGoal({ ...PROFILE, dailyGoalMinutes: 30 });
  await openEditor();
  await userEvent.click(dialog().getByRole('button', { name: '60 分' }));
  await userEvent.click(dialog().getByRole('button', { name: '儲存目標' }));

  expect(screen.getByText('確定每日 60 分鐘嗎？')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: '再想想', hidden: true }));
  expect(update).not.toHaveBeenCalled();
  expect(screen.queryByText('確定每日 60 分鐘嗎？')).not.toBeInTheDocument();
});

it('儲存失敗時顯示錯誤，視窗與調整的值留著', async () => {
  const update = renderGoal(PROFILE);
  update.mockRejectedValue(new ApiError(500, 'unknown'));
  await openEditor();
  await userEvent.click(dialog().getByRole('button', { name: '60 分' }));
  await saveGoal();

  expect(await screen.findByText('儲存失敗，請稍後再試')).toBeInTheDocument();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(dialog().getByText('60', { selector: 'output' })).toBeInTheDocument();
});

it('AC-PROF-07 新使用者的每週目標顯示 1 天，沒設每日目標也能改', async () => {
  renderGoal(PROFILE);
  const input = await weeklyField();
  expect(input).toBeDisabled();
  expect(input).toHaveValue('1 天');
  expect(screen.getByRole('button', { name: '編輯每週目標' })).toBeEnabled();
});

it('AC-PROF-08 第一次把每週目標改為 3 天，確認後立即顯示 3 天，只送出每週目標；加減限 1–7', async () => {
  const update = renderGoal(PROFILE);
  await openWeekly();
  expect(dialog().getByRole('button', { name: '減少 1 天' })).toBeDisabled();
  for (let i = 0; i < 6; i++) {
    await userEvent.click(dialog().getByRole('button', { name: '增加 1 天' }));
  }
  expect(dialog().getByRole('button', { name: '增加 1 天' })).toBeDisabled();
  for (let i = 0; i < 4; i++) {
    await userEvent.click(dialog().getByRole('button', { name: '減少 1 天' }));
  }
  expect(dialog().getByText('3', { selector: 'output' })).toBeInTheDocument();
  await userEvent.click(dialog().getByRole('button', { name: '儲存目標' }));
  expect(screen.getByText('確定每週 3 天嗎？')).toBeInTheDocument();
  expect(screen.getByText('立即生效')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: '確定設定', hidden: true }));

  expect(update).toHaveBeenCalledWith({ weeklyGoalCount: 3 });
  await closed();
  expect(await weeklyField()).toHaveValue('3 天');
});

it('AC-PROF-09 每週目標有待生效的修改時，顯示目前的 3 天與「下週一 12/21 00:00 起改為「5 天」」', async () => {
  renderGoal({
    ...PROFILE,
    ...SET_BEFORE,
    weeklyGoalCount: 3,
    pendingWeeklyGoal: { count: 5, effectiveFrom: '2026-12-21' },
  });
  expect(await weeklyField()).toHaveValue('3 天');
  expect(await weeklyField()).toHaveAccessibleDescription('下週一 12/21 00:00 起改為「5 天」');
  // 目前的天數用到本週日 23:59
  expect(screen.getByText('本次目標只到 12/20 23:59')).toBeInTheDocument();
});

it('改過每週目標後再改，確認框寫下週一 00:00 起生效', async () => {
  renderGoal({ ...PROFILE, ...SET_BEFORE, weeklyGoalCount: 3 });
  await openWeekly();
  expect(dialog().getByText('每次設定皆為下週一 00:00 生效')).toBeInTheDocument();
  await userEvent.click(dialog().getByRole('button', { name: '增加 1 天' }));
  await userEvent.click(dialog().getByRole('button', { name: '儲存目標' }));
  expect(screen.getByText('下週一 00:00 起生效')).toBeInTheDocument();
});

it('NFR-COM-06 只用鍵盤：Tab 到「編輯每週目標」按 Enter 開面板，加一天後儲存並確認', async () => {
  const update = renderGoal(PROFILE);
  await weeklyField();
  const edit = screen.getByRole('button', { name: '編輯每週目標' });
  while (document.activeElement !== edit) await userEvent.tab();
  await userEvent.keyboard('{Enter}');

  dialog().getByRole('button', { name: '增加 1 天' }).focus();
  await userEvent.keyboard('{Enter}');
  expect(dialog().getByText('2', { selector: 'output' })).toBeInTheDocument();
  dialog().getByRole('button', { name: '儲存目標' }).focus();
  await userEvent.keyboard('{Enter}');
  screen.getByRole('button', { name: '確定設定', hidden: true }).focus();
  await userEvent.keyboard('{Enter}');

  expect(update).toHaveBeenCalledWith({ weeklyGoalCount: 2 });
});

it('儲存中不能再改每週目標', async () => {
  const update = renderGoal(PROFILE);
  update.mockReturnValue(new Promise(() => {}));
  await openWeekly();
  await userEvent.click(dialog().getByRole('button', { name: '增加 1 天' }));
  await saveGoal();

  expect(dialog().getByRole('button', { name: '增加 1 天' })).toBeDisabled();
  expect(dialog().getByRole('button', { name: '減少 1 天' })).toBeDisabled();
  expect(dialog().getByRole('button', { name: '儲存目標' })).toBeDisabled();
});

it('自己點進設定目標、還沒看過目標導覽：自動播，從第二步開始', async () => {
  setTourAutoStart(true);
  renderGoal({ ...PROFILE, id: 'u9' });
  await field();
  expect(getTour()).toEqual({ kind: 'goal', index: 1 });
});

it('看過目標導覽就不會再自動播', async () => {
  setTourAutoStart(true);
  markTourSeen('u9', 'goal');
  renderGoal({ ...PROFILE, id: 'u9' });
  await field();
  expect(getTour()).toBeNull();
});

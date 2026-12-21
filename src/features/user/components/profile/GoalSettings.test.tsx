import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { clearSeenTours, getTour, markTourSeen, setTour, setTourAutoStart } from '@/lib/tourStore';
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
  deletionRequestedAt: null,
};

afterEach(() => {
  setTour(null);
  setTourAutoStart(false);
  clearSeenTours();
  localStorage.clear();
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
// 按「儲存目標」後要在確認框再按「確定設定」才會儲存
const saveDaily = async () => {
  await userEvent.click(dialog().getByRole('button', { name: '儲存目標' }));
  await userEvent.click(screen.getByRole('button', { name: '確定設定', hidden: true }));
};

it('欄位平時鎖住，顯示已儲存的目標', async () => {
  renderGoal({ ...PROFILE, dailyGoalMinutes: 30 });
  const input = await field();
  expect(input).toBeDisabled();
  expect(input).toHaveValue('30 分鐘');
});

// AC-PROF-06：新註冊的使用者看到「未設定」，設定 30 分鐘並儲存後顯示 30 分鐘
it('未設定時顯示「未設定」，設定 30 分鐘並儲存後欄位顯示 30 分鐘', async () => {
  const update = renderGoal(PROFILE);
  expect(await field()).toHaveValue('未設定');

  await openEditor();
  expect(dialog().getByRole('button', { name: '儲存目標' })).toBeDisabled();
  await userEvent.click(dialog().getByRole('button', { name: '30 分' }));
  await saveDaily();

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
  await saveDaily();

  expect(update).toHaveBeenCalledWith({ dailyGoalMinutes: 45 });
  // 再次修改：欄位仍是舊設定，旁邊寫生效到哪天 23:59，新設定明日 00:00 起生效
  const pending = await screen.findByText(/^明日 00:00 起改為「/);
  expect(pending).toHaveTextContent('明日 00:00 起改為「45 分鐘」');
  expect(within(pending).getByText('45 分鐘').tagName).toBe('STRONG');
  expect(screen.getByText(/^本次目標只到 \d{1,2}\/\d{1,2} 23:59$/)).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(await field()).toHaveValue('30 分鐘');
});

it('取消目標並儲存會送出 null，欄位回到未設定', async () => {
  const update = renderGoal({ ...PROFILE, dailyGoalMinutes: 30 });
  await field();
  await openEditor();
  await userEvent.click(dialog().getByRole('button', { name: '取消目標' }));
  await saveDaily();

  expect(update).toHaveBeenCalledWith({ dailyGoalMinutes: null });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  // 取消也是明日才生效，欄位仍是舊設定
  expect(await screen.findByText(/^明日 00:00 起改為「/)).toHaveTextContent('「未設定」');
  expect(await field()).toHaveValue('30 分鐘');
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
  await saveDaily();

  expect(await screen.findByText('儲存失敗，請稍後再試')).toBeInTheDocument();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(dialog().getByText('60', { selector: 'output' })).toBeInTheDocument();
});

it('每週運動次數預設「未設置」，加減鈕限 0–7，第一次設置確認後本週生效，之後的修改下週一起生效', async () => {
  renderGoal({ ...PROFILE, dailyGoalMinutes: 30 });
  const weekly = () => screen.findByLabelText('每週運動次數', { selector: 'input' });
  const open = () => userEvent.click(screen.getByRole('button', { name: '編輯每週運動次數' }));
  const press = async (name: string, times: number) => {
    for (let i = 0; i < times; i++) await userEvent.click(dialog().getByRole('button', { name }));
  };
  expect(await weekly()).toHaveValue('未設置');

  await open();
  expect(dialog().getByRole('button', { name: '減少 1 次' })).toBeDisabled();
  await press('增加 1 次', 7);
  expect(dialog().getByRole('button', { name: '增加 1 次' })).toBeDisabled();
  await press('儲存目標', 1);
  expect(await weekly()).toHaveValue('未設置');
  await userEvent.click(screen.getByRole('button', { name: '確定設置', hidden: true }));
  expect(await weekly()).toHaveValue('7 次');

  await open();
  await press('減少 1 次', 7);
  await press('儲存目標', 1);
  await userEvent.click(screen.getByRole('button', { name: '確定設置', hidden: true }));
  expect(await weekly()).toHaveValue('7 次');
  const pending = screen.getByText(/^下週一 \d{1,2}\/\d{1,2} 00:00 起改為「/);
  expect(pending).toHaveTextContent(/起改為「未設置」$/);
  expect(within(pending).getByText('未設置').tagName).toBe('STRONG');
  // 欄位旁寫目前的次數只到本週日 23:59
  expect(screen.getByText(/^本次目標只到 \d{1,2}\/\d{1,2} 23:59$/)).toBeInTheDocument();
});

it('還沒設定每日目標前，每週運動次數的編輯鈕停用', async () => {
  renderGoal(PROFILE);
  await field();
  expect(screen.getByRole('button', { name: '編輯每週運動次數' })).toBeDisabled();
  expect(screen.getByRole('button', { name: '編輯每日運動目標' })).toBeEnabled();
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

it('按「儲存目標」會先跳確認框，按「再想想」不儲存', async () => {
  const update = renderGoal({ ...PROFILE, dailyGoalMinutes: 30 });
  await field();
  await openEditor();
  await userEvent.click(dialog().getByRole('button', { name: '60 分' }));
  await userEvent.click(dialog().getByRole('button', { name: '儲存目標' }));

  expect(screen.getByText('確定每日 60 分鐘嗎？')).toBeInTheDocument();
  expect(update).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: '再想想', hidden: true }));
  expect(update).not.toHaveBeenCalled();
  expect(screen.queryByText('確定每日 60 分鐘嗎？')).not.toBeInTheDocument();
});

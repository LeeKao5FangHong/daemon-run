import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { activityApi } from '@/features/history';
import { userApi, type Profile } from '@/features/user/api';
import { zhTW } from '@/locales/zh-TW';

import { GoalProgressCard } from './GoalProgressCard';

const copy = zhTW.workout;
const START = Date.parse('2026-12-10T10:00:00+08:00');

const profileWith = (dailyGoalMinutes: number | null) =>
  vi
    .spyOn(userApi, 'getProfile')
    .mockResolvedValue({ id: 'u1', nickname: '小跑', dailyGoalMinutes } as Profile);

// 當天已存的紀錄；其中和這次同一個開始時間的是這筆自己，不重複算
const savedToday = (items: { startedAt: number; minutes: number }[]) =>
  vi.spyOn(activityApi, 'getActivities').mockResolvedValue({
    items: items.map((item, index) => ({
      id: `a${index}`,
      startedAt: item.startedAt,
      endedAt: item.startedAt + item.minutes * 60_000,
    })) as never,
    nextCursor: null,
  });

function renderCard(durationSec: number) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <GoalProgressCard startedAt={START} durationSec={durationSec} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('完成冒險的運動目標達成進度', () => {
  it('今日累積（當天其他紀錄加這次）對每日目標，顯示分鐘與百分比', async () => {
    profileWith(60);
    savedToday([{ startedAt: START - 3_600_000, minutes: 10 }]);
    renderCard(20 * 60);

    expect(await screen.findByText('今日 30 / 60 分鐘')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: copy.goalProgressTitle })).toHaveValue(50);
    expect(screen.queryByText(copy.goalProgressDone)).not.toBeInTheDocument();
  });

  it('這筆自己已經存好也不重複計算', async () => {
    profileWith(60);
    savedToday([{ startedAt: START, minutes: 20 }]);
    renderCard(20 * 60);

    expect(await screen.findByText('今日 20 / 60 分鐘')).toBeInTheDocument();
  });

  it('同一分鐘開始的另一筆不會被當成這筆自己而漏算', async () => {
    profileWith(60);
    // 另一筆晚 30 秒開始：開始時間不同，要算進去；和這筆相同的那筆才排除
    savedToday([
      { startedAt: START + 30_000, minutes: 10 },
      { startedAt: START, minutes: 20 },
    ]);
    renderCard(20 * 60);

    expect(await screen.findByText('今日 30 / 60 分鐘')).toBeInTheDocument();
  });

  it('達到目標顯示 100% 與「今日目標已達成！」', async () => {
    profileWith(30);
    savedToday([]);
    renderCard(45 * 60);

    // 達標時寫「已達成 累積 / 目標 分鐘」，和首頁的今日運動目標一致
    expect(await screen.findByText('已達成 45 / 30 分鐘')).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
    // 只寫「今日目標已達成！」，不寫獎勵
    const line = screen.getByText(copy.goalProgressDone);
    expect(line).toHaveTextContent(/^今日目標已達成！$/);
  });

  it('這次之前今天就已達標（目標獎勵早已領過）：不顯示這張卡片', async () => {
    profileWith(30);
    savedToday([{ startedAt: START - 3_600_000, minutes: 35 }]);
    renderCard(20 * 60);

    await vi.waitFor(() => expect(activityApi.getActivities).toHaveBeenCalled());
    expect(screen.queryByText(copy.goalProgressTitle)).not.toBeInTheDocument();
  });

  it('沒設定每日目標時不顯示這張卡片', async () => {
    profileWith(null);
    savedToday([]);
    renderCard(20 * 60);

    await vi.waitFor(() => expect(activityApi.getActivities).toHaveBeenCalled());
    expect(screen.queryByText(copy.goalProgressTitle)).not.toBeInTheDocument();
  });
});

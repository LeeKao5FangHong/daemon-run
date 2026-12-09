import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import { HomePage } from './HomePage';
import type { HomeData } from './api';

const copy = zhTW.home;

function data(overrides: Partial<HomeData> = {}): HomeData {
  const now = Date.now();
  return {
    nickname: '小跑',
    dailyGoal: { type: 'minutes', target: 30 },
    weeklyGoalCount: 5,
    activities: [{ startedAt: now, movingSec: 21 * 60, distanceM: 2000, kcal: 100 }],
    ...overrides,
  };
}

function renderPage(load: () => Promise<HomeData>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <HomePage load={load} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const href = (name: string | RegExp) => screen.getByRole('link', { name }).getAttribute('href');

describe('首頁（#68）', () => {
  afterEach(() => vi.restoreAllMocks());

  it('顯示暱稱、今日 21 / 30 分鐘與 70%', async () => {
    renderPage(() => Promise.resolve(data()));
    expect(await screen.findByRole('heading', { name: /嗨，小跑/ })).toBeInTheDocument();
    expect(screen.getByText('21 / 30 分鐘')).toBeInTheDocument();
    expect(screen.getByText('70%')).toBeInTheDocument();
    expect(screen.getByText('0 / 5 次')).toBeInTheDocument();
  });

  it.each([
    ['distance', 5, '2 / 5 km'],
    ['calories', 300, '100 / 300 大卡'],
  ] as const)('每日目標為 %s 時顯示對應的數值與單位', async (type, target, text) => {
    renderPage(() => Promise.resolve(data({ dailyGoal: { type, target } })));
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it('達成日有心情顯示心情，沒有心情顯示打勾', async () => {
    const done = { movingSec: 40 * 60, distanceM: 4000, kcal: 300 };
    renderPage(() =>
      Promise.resolve(data({ activities: [{ ...done, startedAt: Date.now(), mood: 'happy' }] })),
    );
    expect(await screen.findByText(copy.mood.happy)).toBeInTheDocument();
    expect(screen.queryByText(copy.achieved)).not.toBeInTheDocument();
  });

  it('沒有心情的達成日顯示打勾', async () => {
    const done = { startedAt: Date.now(), movingSec: 40 * 60, distanceM: 4000, kcal: 300 };
    renderPage(() => Promise.resolve(data({ activities: [done] })));
    expect(await screen.findByText(copy.achieved)).toBeInTheDocument();
  });

  it('按鈕與本週進度連到對應頁面', async () => {
    renderPage(() => Promise.resolve(data()));
    await screen.findByRole('heading', { name: /嗨，小跑/ });
    expect(href(new RegExp(copy.weekTitle))).toBe('/mood-calendar');
    expect(href(copy.start)).toBe('/workout/select');
    expect(href(copy.links.records)).toBe('/history');
    expect(href(copy.links.overview)).toBe('/overview');
    expect(href(copy.links.badges)).toBe('/badges');
    expect(href(copy.links.notificationSettings)).toBe('/notifications/settings');
    expect(href(copy.links.settings)).toBe('/profile');
  });

  it('尚無紀錄時顯示提示', async () => {
    renderPage(() => Promise.resolve(data({ activities: [] })));
    expect(await screen.findByText(copy.empty)).toBeInTheDocument();
  });

  it('載入失敗可重試', async () => {
    const load = vi
      .fn<() => Promise<HomeData>>()
      .mockRejectedValueOnce(new Error('x'))
      .mockResolvedValue(data());
    renderPage(load);
    fireEvent.click(await screen.findByRole('button', { name: zhTW.state.retry }));
    expect(await screen.findByRole('heading', { name: /嗨，小跑/ })).toBeInTheDocument();
  });

  it('載入中顯示狀態', () => {
    renderPage(() => new Promise(() => {}));
    expect(screen.getByRole('status')).toBeInTheDocument();
  });
});

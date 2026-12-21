import { afterEach, describe, expect, it, vi } from 'vitest';

import { activityApi } from '@/features/history';

import { loadHome } from './api';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('首頁資料', () => {
  it('取本週（週一起）的真實紀錄，沒有紀錄就是空的', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-23T04:00:00Z') });
    const get = vi
      .spyOn(activityApi, 'getActivities')
      .mockResolvedValue({ items: [], nextCursor: null });

    const { activities } = await loadHome();

    expect(activities).toEqual([]);
    expect(get).toHaveBeenCalledWith(
      expect.objectContaining({
        fromDay: Date.parse('2026-12-21T00:00:00+08:00'),
        toDay: Date.parse('2026-12-23T00:00:00+08:00'),
        includeHidden: false,
      }),
    );
  });

  it('跨多頁取完，心情與時間換成首頁用的格式', async () => {
    const item = {
      id: 'a',
      type: 'run' as const,
      title: 't',
      startedAt: 1_000_000,
      endedAt: 1_000_000 + 30 * 60_000,
      distanceM: 5000,
      avgSpeedMps: 2.7,
      kcal: 300,
      isHidden: false,
      mood: 'neutral' as const,
    };
    vi.spyOn(activityApi, 'getActivities')
      .mockResolvedValueOnce({ items: [item], nextCursor: 'next' })
      .mockResolvedValueOnce({ items: [{ ...item, id: 'b', mood: null }], nextCursor: null });

    const { activities } = await loadHome();

    expect(activities).toHaveLength(2);
    expect(activities[0]).toEqual({
      startedAt: 1_000_000,
      movingSec: 1800,
      distanceM: 5000,
      kcal: 300,
      mood: 'ok',
    });
    expect(activities[1].mood).toBeUndefined();
  });
});

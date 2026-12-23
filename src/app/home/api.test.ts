import { afterEach, describe, expect, it, vi } from 'vitest';

import { activityApi } from '@/features/history';
import type { ActivitySummary } from '@/features/history/types';

import { loadWeekActivities } from './api';

function summary(id: string, localDate: string): ActivitySummary {
  const startedAt = Date.parse(`${localDate}T08:00:00+08:00`);
  return {
    id,
    type: 'run',
    startedAt,
    endedAt: startedAt + 1_800_000,
    movingSec: 1800,
    localDate,
    distanceM: 5000,
    avgSpeedMps: 2.8,
    kcal: 300,
    isHidden: false,
    title: '跑步',
    mood: 'happy',
  };
}

afterEach(() => vi.restoreAllMocks());

describe('loadWeekActivities', () => {
  // 2026-12-09（週三）台灣時間中午
  const NOW = Date.parse('2026-12-09T12:00:00+08:00');

  it('從本週一前一天起讀完所有分頁，只留下本週（個人資料時區）的紀錄', async () => {
    const getActivities = vi
      .spyOn(activityApi, 'getActivities')
      .mockResolvedValueOnce({
        items: [summary('a', '2026-12-09'), summary('b', '2026-12-07')],
        nextCursor: 'next',
      })
      .mockResolvedValueOnce({ items: [summary('c', '2026-12-06')], nextCursor: null });

    const list = await loadWeekActivities('Asia/Taipei', NOW);

    expect(list.map((item) => item.localDate)).toEqual(['2026-12-09', '2026-12-07']);
    expect(list[0]).toEqual({
      localDate: '2026-12-09',
      startedAt: Date.parse('2026-12-09T08:00:00+08:00'),
      movingSec: 1800,
      mood: 'happy',
    });
    expect(getActivities).toHaveBeenCalledTimes(2);
    expect(getActivities.mock.calls[0][0]).toMatchObject({
      includeHidden: false,
      fromDay: Date.parse('2026-12-06T00:00:00+08:00'),
      toDay: null,
      cursor: null,
    });
    expect(getActivities.mock.calls[1][0]).toMatchObject({ cursor: 'next' });
  });

  it('NFR-COM-10 洛杉磯的使用者：台灣週一早上仍讀洛杉磯的上一週（12/7–12/13）', async () => {
    const getActivities = vi.spyOn(activityApi, 'getActivities').mockResolvedValue({
      items: [summary('a', '2026-12-14'), summary('b', '2026-12-13'), summary('c', '2026-12-07')],
      nextCursor: null,
    });

    const list = await loadWeekActivities(
      'America/Los_Angeles',
      Date.parse('2026-12-14T08:00:00+08:00'),
    );

    expect(list.map((item) => item.localDate)).toEqual(['2026-12-13', '2026-12-07']);
    expect(getActivities.mock.calls[0][0]).toMatchObject({
      fromDay: Date.parse('2026-12-06T00:00:00+08:00'),
    });
  });

  it('讀取失敗時往外丟，讓首頁顯示錯誤（FR-HOME-07）', async () => {
    vi.spyOn(activityApi, 'getActivities').mockRejectedValue(new Error('E_500'));
    await expect(loadWeekActivities('Asia/Taipei', NOW)).rejects.toThrow('E_500');
  });
});

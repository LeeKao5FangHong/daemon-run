import { describe, expect, it } from 'vitest';

import { getTodayProgress, getWeekProgress, type HomeActivity } from './progress';

// 2026-12-09（星期三）20:00 台灣時間
const NOW = Date.parse('2026-12-09T20:00:00+08:00');
const MINUTES_30 = { type: 'minutes', target: 30 } as const;

function activity(at: string, overrides: Partial<HomeActivity> = {}): HomeActivity {
  return {
    startedAt: Date.parse(`${at}+08:00`),
    movingSec: 31 * 60,
    distanceM: 3000,
    kcal: 200,
    ...overrides,
  };
}

describe('今日目標', () => {
  it('30 分鐘目標、今日 21 分鐘時為 70%', () => {
    const list = [activity('2026-12-09T07:00:00', { movingSec: 21 * 60 })];
    expect(getTodayProgress(list, MINUTES_30, NOW)).toEqual({ done: 21, percent: 70 });
  });

  it('距離以公里、熱量以大卡加總', () => {
    const list = [activity('2026-12-09T07:00:00'), activity('2026-12-09T18:00:00')];
    expect(getTodayProgress(list, { type: 'distance', target: 5 }, NOW).done).toBe(6);
    expect(getTodayProgress(list, { type: 'calories', target: 500 }, NOW).done).toBe(400);
  });

  it('不算昨天、隱藏與刪除的紀錄', () => {
    const list = [
      activity('2026-12-08T23:59:00'),
      activity('2026-12-09T07:00:00', { hidden: true }),
      activity('2026-12-09T08:00:00', { deleted: true }),
    ];
    expect(getTodayProgress(list, MINUTES_30, NOW).done).toBe(0);
  });
});

describe('本週進度', () => {
  it('同一天兩筆都超過目標只算 1 次', () => {
    const list = [activity('2026-12-07T07:00:00'), activity('2026-12-07T19:00:00')];
    expect(getWeekProgress(list, MINUTES_30, NOW)).toHaveLength(1);
  });

  it('兩筆加起來達標也算；未達標的日子與上週不算', () => {
    const half = { movingSec: 15 * 60 };
    const list = [
      activity('2026-12-06T07:00:00'),
      activity('2026-12-07T07:00:00', half),
      activity('2026-12-07T19:00:00', half),
      activity('2026-12-08T07:00:00', half),
    ];
    expect(getWeekProgress(list, MINUTES_30, NOW).map((day) => day.date)).toEqual(['2026-12-07']);
  });

  it('心情取當天最後一筆有心情的紀錄', () => {
    const list = [
      activity('2026-12-07T20:00:00'),
      activity('2026-12-07T19:00:00', { mood: 'sad' }),
      activity('2026-12-07T07:00:00', { mood: 'happy' }),
      activity('2026-12-08T07:00:00'),
    ];
    expect(getWeekProgress(list, MINUTES_30, NOW).map((day) => day.mood)).toEqual([
      'sad',
      undefined,
    ]);
  });
});

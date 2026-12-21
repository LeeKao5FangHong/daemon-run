import { describe, expect, it } from 'vitest';

import {
  getTodayProgress,
  getWeekProgress,
  localToday,
  mondayOf,
  type HomeActivity,
} from './progress';

// 2026-12-09 是星期三，本週一 2026-12-07
const TODAY = '2026-12-09';

function activity(localDate: string, overrides: Partial<HomeActivity> = {}): HomeActivity {
  return {
    localDate,
    startedAt: Date.parse(`${localDate}T08:00:00+08:00`),
    movingSec: 31 * 60,
    mood: null,
    ...overrides,
  };
}

describe('今日運動（FR-HOME-02、03）', () => {
  it('AC-HOME-02 30 分鐘目標、今天 21 分 30 秒：21 分鐘、71%（都無條件捨去）', () => {
    const list = [activity(TODAY, { movingSec: 21 * 60 + 30 })];
    expect(getTodayProgress(list, 30, TODAY)).toEqual({ done: 21, percent: 71 });
  });

  it('AC-HOME-03 兩筆各 20 分鐘：合計 40 分鐘，百分比照算（畫面最多顯示 100%）', () => {
    const list = [activity(TODAY, { movingSec: 20 * 60 }), activity(TODAY, { movingSec: 20 * 60 })];
    expect(getTodayProgress(list, 30, TODAY)).toEqual({ done: 40, percent: 133 });
  });

  it('沒有每日目標時只算分鐘，百分比為 null', () => {
    const list = [activity(TODAY, { movingSec: 21 * 60 })];
    expect(getTodayProgress(list, null, TODAY)).toEqual({ done: 21, percent: null });
  });

  it('不算昨天的紀錄', () => {
    expect(getTodayProgress([activity('2026-12-08')], 30, TODAY).done).toBe(0);
  });
});

describe('本週運動進度（FR-HOME-05）', () => {
  it('AC-HOME-06 週一、週三各一筆，週三那筆開心：兩個達成日，週一沒有心情', () => {
    const list = [
      activity('2026-12-07'),
      activity('2026-12-09', { mood: 'happy' }),
      // 上週日不算
      activity('2026-12-06', { mood: 'sad' }),
    ];
    expect(getWeekProgress(list, TODAY)).toEqual([
      { date: '2026-12-07', mood: undefined },
      { date: '2026-12-09', mood: 'happy' },
    ]);
  });

  it('有紀錄就算達成，與移動時間無關；同一天多筆只算一天', () => {
    const list = [
      activity('2026-12-07', { movingSec: 60 }),
      activity('2026-12-07', { movingSec: 60 }),
    ];
    expect(getWeekProgress(list, TODAY)).toHaveLength(1);
  });

  it('心情取當天最後一筆有心情的紀錄', () => {
    const at = (hour: number) =>
      Date.parse(`2026-12-07T${String(hour).padStart(2, '0')}:00:00+08:00`);
    const list = [
      activity('2026-12-07', { startedAt: at(20) }),
      activity('2026-12-07', { startedAt: at(19), mood: 'sad' }),
      activity('2026-12-07', { startedAt: at(7), mood: 'happy' }),
    ];
    expect(getWeekProgress(list, TODAY)[0].mood).toBe('sad');
  });
});

describe('今天與本週依個人資料的時區（NFR-COM-10）', () => {
  it('台灣 12/10 早上 8 點，在洛杉磯還是 12/9', () => {
    const now = Date.parse('2026-12-10T08:00:00+08:00');
    expect(localToday(now, 'Asia/Taipei')).toBe('2026-12-10');
    expect(localToday(now, 'America/Los_Angeles')).toBe('2026-12-09');
  });

  it('週日的本週一是 6 天前', () => {
    expect(mondayOf('2026-12-13')).toBe('2026-12-07');
    expect(mondayOf('2026-12-07')).toBe('2026-12-07');
  });
});

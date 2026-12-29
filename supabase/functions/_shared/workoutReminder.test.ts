import { describe, expect, it } from 'vitest';

import { dueReminders } from './workoutReminder.ts';

// 2026-12-23 是星期三；台灣時間 = UTC+8
const at = (iso: string) => Date.parse(iso);

describe('dueReminders', () => {
  const slots = [{ weekday: 3, time: '07:00' }];

  it('到點與到點後 15 分鐘內（不含第 15 分鐘）算到點', () => {
    expect(dueReminders(slots, at('2026-12-23T07:00:00+08:00'), 'Asia/Taipei')).toEqual([
      { date: '2026-12-23', time: '07:00' },
    ]);
    expect(dueReminders(slots, at('2026-12-23T07:14:59+08:00'), 'Asia/Taipei')).toHaveLength(1);
    expect(dueReminders(slots, at('2026-12-23T07:15:00+08:00'), 'Asia/Taipei')).toHaveLength(0);
  });

  it('還沒到點、或星期不對都不算', () => {
    expect(dueReminders(slots, at('2026-12-23T06:59:00+08:00'), 'Asia/Taipei')).toHaveLength(0);
    expect(dueReminders(slots, at('2026-12-24T07:05:00+08:00'), 'Asia/Taipei')).toHaveLength(0);
  });

  it('依使用者時區判斷星期與時間', () => {
    // 台灣 12/23 07:05 = 東京 08:05（設 08:00）、洛杉磯 12/22 15:05（星期二）
    const now = at('2026-12-23T07:05:00+08:00');
    expect(dueReminders([{ weekday: 3, time: '08:00' }], now, 'Asia/Tokyo')).toHaveLength(1);
    expect(dueReminders([{ weekday: 2, time: '15:00' }], now, 'America/Los_Angeles')).toHaveLength(
      1,
    );
    expect(dueReminders(slots, now, 'America/Los_Angeles')).toHaveLength(0);
  });

  it('跨午夜：排程在 00:05 跑、設定 23:55 的前一天提醒，日期記前一天', () => {
    const due = dueReminders(
      [{ weekday: 2, time: '23:55' }],
      at('2026-12-23T00:05:00+08:00'),
      'Asia/Taipei',
    );
    expect(due).toEqual([{ date: '2026-12-22', time: '23:55' }]);
  });

  it('同一天設定多個時間，各自判斷', () => {
    const many = [
      { weekday: 3, time: '07:00' },
      { weekday: 3, time: '19:00' },
    ];
    expect(dueReminders(many, at('2026-12-23T19:10:00+08:00'), 'Asia/Taipei')).toEqual([
      { date: '2026-12-23', time: '19:00' },
    ]);
  });
});

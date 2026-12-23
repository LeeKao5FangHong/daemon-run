import type { SupabaseClient } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  evaluateBadges,
  judgeBadges,
  parseBadgeConditions,
  parseBadgeRule,
  type CountedActivity,
} from './badges.ts';
import { createNotification } from './notify.ts';

vi.mock('./notify.ts', () => ({ createNotification: vi.fn(async () => 'notification-id') }));

const run = (distanceM: number | null): CountedActivity => ({
  type: 'run',
  distanceM,
  movingSec: 1800,
  kcal: 150,
});

const run100 = {
  id: 'run-100',
  name: '跑步 100 公里',
  rule: { metric: 'distance', threshold: 100, activityType: 'run' },
};

const at = (startedAt: string): CountedActivity => ({ ...run(1000), startedAt });

describe('judgeBadges', () => {
  it('AC-BADGE-01 98 公里再跑 3 公里就達標', () => {
    const before = judgeBadges([run100], [run(98_000)], new Set());
    expect(before).toEqual([
      { badgeId: 'run-100', name: '跑步 100 公里', progress: 98, reached: false },
    ]);

    const [after] = judgeBadges([run100], [run(98_000), run(3000)], new Set());
    expect(after).toMatchObject({ progress: 101, reached: true });
  });

  it('AC-BADGE-05 不計入的紀錄移除後進度下降', () => {
    // 隱藏與已刪除的紀錄由查詢排除，這裡拿到的就是少了那筆 5 公里的清單
    expect(judgeBadges([run100], [run(93_000)], new Set())[0].progress).toBe(93);
  });

  it('AC-BADGE-03 已取得的徽章只更新進度，不再回報達標', () => {
    const [result] = judgeBadges([run100], [run(101_000), run(5000)], new Set(['run-100']));
    expect(result).toMatchObject({ progress: 106, reached: false });
  });

  it('已取得後紀錄變少，只降進度、不收回', () => {
    const [result] = judgeBadges([run100], [run(50_000)], new Set(['run-100']));
    expect(result).toMatchObject({ progress: 50, reached: false });
  });

  it('只算規則指定的運動類型，沒有距離的紀錄當 0', () => {
    const walk: CountedActivity = { ...run(4000), type: 'walk' };
    expect(judgeBadges([run100], [walk, run(null), run(1000)], new Set())[0].progress).toBe(1);
  });

  it.each([
    ['activity_count', 2, 2],
    ['duration', 60, 60],
    ['kcal', 300, 300],
  ])('%s 達到門檻', (metric, threshold, progress) => {
    const badge = { id: 'b', name: 'b', rule: { metric, threshold } };
    expect(judgeBadges([badge], [run(1000), run(1000)], new Set())[0]).toMatchObject({
      progress,
      reached: true,
    });
  });

  it('進度無條件捨去到一位小數，差一點不算達標', () => {
    const [result] = judgeBadges([run100], [run(99_960)], new Set());
    expect(result).toMatchObject({ progress: 99.9, reached: false });
  });

  it('格式不對的規則先略過', () => {
    const badges = [
      { id: 'x', name: 'x', rule: { metric: 'steps', threshold: 1 } },
      { id: 'y', name: 'y', rule: { metric: 'distance' } },
    ];
    expect(judgeBadges(badges, [run(1000)], new Set())).toEqual([]);
  });

  describe('多條件規則（鐵人三項）', () => {
    const ironman = {
      id: 'ironman',
      name: '鐵人三項',
      rule: {
        conditions: [
          { metric: 'distance', threshold: 100, activityType: 'walk' },
          { metric: 'distance', threshold: 100, activityType: 'run' },
          { metric: 'distance', threshold: 100, activityType: 'ride' },
        ],
      },
    };
    const on = (type: CountedActivity['type'], km: number): CountedActivity => ({
      ...run(km * 1000),
      type,
    });

    it('進度是已達標的條件數，三條都達標才取得', () => {
      const two = [on('walk', 100), on('run', 120), on('ride', 99)];
      expect(judgeBadges([ironman], two, new Set())[0]).toMatchObject({
        progress: 2,
        reached: false,
      });
      const all = [...two, on('ride', 1)];
      expect(judgeBadges([ironman], all, new Set())[0]).toMatchObject({
        progress: 3,
        reached: true,
      });
    });

    it('每一條只算自己的運動類型，不能用同一種運動湊滿', () => {
      expect(judgeBadges([ironman], [on('run', 300)], new Set())[0]).toMatchObject({
        progress: 1,
        reached: false,
      });
    });

    it('已取得的只更新進度，不再回報達標', () => {
      const result = judgeBadges(
        [ironman],
        [on('walk', 100), on('run', 100), on('ride', 100)],
        new Set(['ironman']),
      );
      expect(result[0]).toMatchObject({ progress: 3, reached: false });
    });

    it('parseBadgeConditions 沒有條件、含連續類 metric 或門檻不對時回傳 null', () => {
      expect(parseBadgeConditions(ironman.rule)).toHaveLength(3);
      expect(parseBadgeConditions({ conditions: [] })).toBeNull();
      expect(
        parseBadgeConditions({ conditions: [{ metric: 'active_days', threshold: 7 }] }),
      ).toBeNull();
      expect(
        parseBadgeConditions({ conditions: [{ metric: 'distance', threshold: 0 }] }),
      ).toBeNull();
      expect(parseBadgeConditions({ metric: 'distance', threshold: 100 })).toBeNull();
    });
  });

  describe('期間限定', () => {
    const christmas = {
      id: 'xmas',
      name: '2026 聖誕節',
      rule: { metric: 'activity_count', threshold: 1 },
      category: 'limited',
      starts_at: '2026-12-25T00:00:00+08:00',
      ends_at: '2026-12-26T00:00:00+08:00',
    };
    it('只計算活動期間開始的紀錄，結束時間不含', () => {
      const outside = [at('2026-12-24T23:59:00+08:00'), at('2026-12-26T00:00:00+08:00')];
      expect(judgeBadges([christmas], outside, new Set())[0]).toMatchObject({
        progress: 0,
        reached: false,
      });

      // 資料庫回傳 UTC，台北 12/25 00:00 是 12/24 16:00Z
      const inside = [at('2026-12-24T16:00:00+00:00')];
      expect(judgeBadges([christmas], inside, new Set())[0]).toMatchObject({
        progress: 1,
        reached: true,
      });
    });

    it('三天期間：前兩天、當天都算，結束日不含', () => {
      const threeDays = {
        ...christmas,
        starts_at: '2026-12-23T00:00:00+08:00',
        ends_at: '2026-12-26T00:00:00+08:00',
      };
      for (const time of ['2026-12-23T08:00:00+08:00', '2026-12-25T23:59:00+08:00']) {
        expect(judgeBadges([threeDays], [at(time)], new Set())[0]).toMatchObject({ reached: true });
      }
      for (const time of ['2026-12-22T23:59:00+08:00', '2026-12-26T00:00:00+08:00']) {
        expect(judgeBadges([threeDays], [at(time)], new Set())[0]).toMatchObject({
          reached: false,
        });
      }
    });

    it('沒有設定期間的期間限定徽章不發放', () => {
      const badge = { ...christmas, ends_at: null };
      expect(judgeBadges([badge], [at('2026-12-25T10:00:00+08:00')], new Set())).toEqual([]);
    });
  });

  it('parseBadgeRule 回傳單位用得到的欄位', () => {
    expect(parseBadgeRule(run100.rule)).toEqual(run100.rule);
    expect(parseBadgeRule(null)).toBeNull();
  });
});

interface FakeData {
  badges?: unknown[];
  activities?: unknown[];
  owned?: unknown[];
  granted?: string[];
}

// 只做出 evaluateBadges 用到的查詢鏈；filters 記下每張表的條件
function fakeAdmin({ badges = [], activities = [], owned = [], granted = [] }: FakeData) {
  const filters: Record<string, unknown[][]> = {};
  const tables: Record<string, unknown[]> = { badges, activities, user_badges: owned };
  const rpc = vi.fn(async () => ({ data: granted, error: null }));
  const from = vi.fn((table: string) => {
    // 沒分頁的查詢直接 await，分頁的查詢用 range 取一段
    const builder: Record<string, unknown> & Promise<unknown> = Object.assign(
      Promise.resolve({ data: tables[table], error: null }),
      {} as Record<string, unknown>,
    );
    for (const method of ['select', 'eq', 'is', 'in', 'order']) {
      builder[method] = (...args: unknown[]) => {
        (filters[table] ??= []).push([method, ...args]);
        return builder;
      };
    }
    builder.range = async (start: number, end: number) => ({
      data: tables[table].slice(start, end + 1),
      error: null,
    });
    return builder;
  });
  return { admin: { from, rpc } as unknown as SupabaseClient, from, rpc, filters };
}

const row = { type: 'run', distance_m: '3000.0', moving_sec: 1200, kcal: '100.0' };
const badgeRows = [run100, { ...run100, id: 'run-1', name: '跑步 1 公里', rule: oneKm() }];

function oneKm() {
  return { metric: 'distance', threshold: 1, activityType: 'run' };
}

const weeks4 = { id: 'w4', name: '持續 4 週', rule: { metric: 'active_weeks', threshold: 4 } };
const on = (...dates: string[]): CountedActivity[] =>
  dates.map((localDate) => ({ ...run(1000), localDate }));
// 2026-12-09 是週三；前面各週的週一為 11/09、11/16、11/23、11/30
const TODAY = '2026-12-09';
const judgeWeeks = (activities: CountedActivity[], earned: string[] = []) =>
  judgeBadges([weeks4], activities, new Set(earned), TODAY)[0];

describe('judgeBadges 連續週數', () => {
  it('每週（週一至週日）至少 1 天有紀錄就算一週，同一週多筆只算一次', () => {
    // 11/22 是週日、11/23 是週一，分屬不同週
    const result = judgeWeeks(on('2026-11-22', '2026-11-23', '2026-11-25', '2026-12-05'));
    expect(result).toMatchObject({ progress: 3, reached: false });
  });

  it('連續 4 週達標，本週還沒有紀錄不算中斷', () => {
    const result = judgeWeeks(on('2026-11-09', '2026-11-18', '2026-11-29', '2026-12-06'));
    expect(result).toMatchObject({ progress: 4, reached: true });
  });

  it('上週和本週都沒有紀錄，目前週數歸零', () => {
    const result = judgeWeeks(on('2026-11-16', '2026-11-23'));
    expect(result).toMatchObject({ progress: 0, reached: false });
  });

  it('中斷過就從中斷後重新算', () => {
    const result = judgeWeeks(on('2026-11-09', '2026-11-30', '2026-12-07'));
    expect(result).toMatchObject({ progress: 2, reached: false });
  });

  it('補登的舊紀錄湊滿連續 4 週也算達成', () => {
    const result = judgeWeeks(on('2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28'));
    expect(result).toMatchObject({ progress: 4, reached: true });
  });

  it('已取得的徽章顯示最長週數，不會因中斷歸零', () => {
    const result = judgeWeeks(
      on('2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28', '2026-12-07'),
      ['w4'],
    );
    expect(result).toMatchObject({ progress: 4, reached: false });
  });

  it('只算規則指定的運動類型', () => {
    const badge = { ...weeks4, rule: { ...weeks4.rule, activityType: 'walk' } };
    const activities = on('2026-11-30', '2026-12-07');
    activities[0] = { ...activities[0], type: 'walk' };
    expect(judgeBadges([badge], activities, new Set(), TODAY)[0].progress).toBe(1);
  });
});

const days7 = { id: 'd7', name: '連續達成7天', rule: { metric: 'active_days', threshold: 7 } };
const judgeDays = (activities: CountedActivity[], earned: string[] = []) =>
  judgeBadges([days7], activities, new Set(earned), TODAY)[0];

describe('judgeBadges 連續天數', () => {
  it('AC-BADGE-13 前 6 天每天都有紀錄，今天再一筆就取得', () => {
    const before = on('2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07');
    expect(judgeDays([...before, ...on('2026-12-08')])).toMatchObject({
      progress: 6,
      reached: false,
    });
    expect(judgeDays([...before, ...on('2026-12-08', '2026-12-09')])).toMatchObject({
      progress: 7,
      reached: true,
    });
  });

  it('AC-BADGE-14 連續 5 天後中斷一天，昨天又有紀錄、今天還沒有，進度是 1', () => {
    const result = judgeDays(
      on('2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-08'),
    );
    expect(result).toMatchObject({ progress: 1, reached: false });
  });

  it('AC-BADGE-15 同一天多筆只算 1 天', () => {
    const result = judgeDays(
      on(
        '2026-12-03',
        '2026-12-04',
        '2026-12-04',
        '2026-12-04',
        '2026-12-05',
        '2026-12-06',
        '2026-12-07',
        '2026-12-08',
      ),
    );
    expect(result).toMatchObject({ progress: 6, reached: false });
  });

  it('昨天和今天都沒有紀錄，目前天數歸零', () => {
    expect(judgeDays(on('2026-12-05', '2026-12-06', '2026-12-07'))).toMatchObject({
      progress: 0,
      reached: false,
    });
  });

  it('跨月、跨週也算連續；補登的舊紀錄湊滿 7 天也算達成', () => {
    const result = judgeDays(
      on(
        '2026-10-28',
        '2026-10-29',
        '2026-10-30',
        '2026-10-31',
        '2026-11-01',
        '2026-11-02',
        '2026-11-03',
      ),
    );
    expect(result).toMatchObject({ progress: 7, reached: true });
  });

  it('已取得的徽章顯示最長天數，不會因中斷歸零', () => {
    const result = judgeDays(
      on(
        '2026-10-28',
        '2026-10-29',
        '2026-10-30',
        '2026-10-31',
        '2026-11-01',
        '2026-11-02',
        '2026-11-03',
      ),
      ['d7'],
    );
    expect(result).toMatchObject({ progress: 7, reached: false });
  });
});

describe('evaluateBadges', () => {
  beforeEach(() => {
    vi.mocked(createNotification).mockClear();
  });

  it('只讀上架中的徽章、本人未隱藏未刪除的紀錄', async () => {
    const { admin, filters } = fakeAdmin({ badges: badgeRows, activities: [row] });
    await evaluateBadges(admin, 'user-1', 'activity-1');

    expect(filters.badges).toContainEqual(['eq', 'status', 'active']);
    expect(filters.activities).toContainEqual(['eq', 'user_id', 'user-1']);
    expect(filters.activities).toContainEqual(['eq', 'hidden', false]);
    expect(filters.activities).toContainEqual(['is', 'deleted_at', null]);
    expect(filters.user_badges).toContainEqual(['eq', 'user_id', 'user-1']);
  });

  it('把進度交給資料庫函式，只回傳這次新發放的徽章', async () => {
    const { admin, rpc } = fakeAdmin({
      badges: badgeRows,
      activities: [row],
      granted: ['run-1'],
    });

    await expect(evaluateBadges(admin, 'user-1', 'activity-1')).resolves.toEqual([
      { badgeId: 'run-1', action: 'grant' },
    ]);
    expect(rpc).toHaveBeenCalledWith('save_badge_results', {
      p_user_id: 'user-1',
      p_activity_id: 'activity-1',
      p_rows: [
        { badgeId: 'run-100', progress: 3, reached: false },
        { badgeId: 'run-1', progress: 3, reached: true },
      ],
    });
  });

  it('紀錄超過一頁時分批讀完', async () => {
    const { admin, rpc } = fakeAdmin({
      badges: [run100],
      activities: Array.from({ length: 1200 }, () => ({ ...row, distance_m: '100.0' })),
    });
    await evaluateBadges(admin, 'user-1', 'activity-1');

    expect(rpc).toHaveBeenCalledWith(
      'save_badge_results',
      expect.objectContaining({ p_rows: [{ badgeId: 'run-100', progress: 120, reached: true }] }),
    );
  });

  it('沒有上架的徽章時不讀紀錄、不寫入', async () => {
    const { admin, from, rpc } = fakeAdmin({});
    await expect(evaluateBadges(admin, 'user-1', 'activity-1')).resolves.toEqual([]);
    expect(from).toHaveBeenCalledTimes(1);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('新發放時發一則通知，列出名稱', async () => {
    const { admin } = fakeAdmin({
      badges: badgeRows,
      activities: [row],
      granted: ['run-100', 'run-1'],
    });
    await evaluateBadges(admin, 'user-1', 'activity-1');

    expect(createNotification).toHaveBeenCalledTimes(1);
    expect(createNotification).toHaveBeenCalledWith(admin, {
      userId: 'user-1',
      type: 'badge_earned',
      title: '獲得新徽章',
      body: '你獲得了「跑步 100 公里」、「跑步 1 公里」',
      link: '/badges',
    });
  });

  it('沒有新發放時不發通知', async () => {
    const { admin } = fakeAdmin({ badges: badgeRows, activities: [row] });
    await evaluateBadges(admin, 'user-1', 'activity-1');
    expect(createNotification).not.toHaveBeenCalled();
  });

  it('通知失敗仍回傳取得的徽章', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(createNotification).mockRejectedValueOnce(new Error('notify down'));
    const { admin } = fakeAdmin({ badges: badgeRows, activities: [row], granted: ['run-1'] });

    await expect(evaluateBadges(admin, 'user-1', 'activity-1')).resolves.toEqual([
      { badgeId: 'run-1', action: 'grant' },
    ]);
  });

  it('判斷失敗不讓已存好的紀錄變成錯誤，回傳空陣列', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { admin, rpc } = fakeAdmin({ badges: badgeRows, activities: [row] });
    rpc.mockResolvedValueOnce({ data: null, error: new Error('db down') } as never);

    await expect(evaluateBadges(admin, 'user-1', 'activity-1')).resolves.toEqual([]);
    expect(log).toHaveBeenCalled();
  });
});

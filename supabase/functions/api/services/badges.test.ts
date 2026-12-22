import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { badgeListResponseSchema } from '../../../../src/types/api/notifications.ts';
import { listBadges } from './badges.ts';

const badge = (id: string, rule: unknown) => ({
  id,
  name: '跑步 100 公里',
  description: '累計跑步 100 公里',
  icon_url: '/badges/run-100.svg',
  category: 'count',
  rule,
});

// 只做出 listBadges 用到的查詢鏈
// activities 是最近一筆紀錄（連續天數用）；currentStreakWeeks 是趨勢的目前持續週數
function fakeDb(
  badges: unknown[],
  mine: unknown[],
  {
    activities = [],
    currentStreakWeeks = 1,
  }: { activities?: unknown[]; currentStreakWeeks?: number } = {},
) {
  const tables: Record<string, unknown[]> = { badges, user_badges: mine, activities };
  return {
    rpc: async (name: string) => ({
      data: name === 'get_personal_records' ? { currentStreakWeeks } : null,
      error: null,
    }),
    from: (table: string) => {
      const builder = {
        select: () => builder,
        eq: () => builder,
        is: () => builder,
        limit: () => builder,
        order: () => builder,
        ilike: () => builder,
        returns: async () => ({ data: tables[table], error: null }),
      };
      return builder;
    },
  } as unknown as SupabaseClient;
}

const ID = '11111111-1111-4111-8111-111111111111';

describe('listBadges', () => {
  it('AC-BADGE-04 累計 98 公里的距離徽章回傳進度、目標與單位', async () => {
    const db = fakeDb(
      [badge(ID, { metric: 'distance', threshold: 100, activityType: 'run' })],
      [{ badge_id: ID, progress: 98, granted_at: null, revoked_at: null }],
    );
    const result = await listBadges(db, 'user-1');

    expect(badgeListResponseSchema.parse(result).items[0]).toMatchObject({
      progress: 98,
      target: 100,
      unit: 'km',
      earnedAt: null,
    });
  });

  it('還沒判斷過時進度是 null；規則格式不對時沒有目標與單位', async () => {
    const result = await listBadges(fakeDb([badge(ID, {})], []), 'user-1');

    expect(result.items[0]).toMatchObject({ progress: null, target: null, unit: null });
  });

  it('回傳規則指定的運動類型：「第一次跑步」為 run，「第一次紀錄」為 null', async () => {
    const OTHER = '22222222-2222-4222-8222-222222222222';
    const db = fakeDb(
      [
        badge(ID, { metric: 'activity_count', threshold: 1, activityType: 'run' }),
        badge(OTHER, { metric: 'activity_count', threshold: 1 }),
      ],
      [],
    );
    const { items } = badgeListResponseSchema.parse(await listBadges(db, 'user-1'));

    expect(items.map((item) => item.activityType)).toEqual(['run', null]);
  });
});

const weeklyProgress = async (currentStreakWeeks: number, granted_at: string | null = null) => {
  const db = fakeDb(
    [badge(ID, { metric: 'active_weeks', threshold: 4 })],
    [{ badge_id: ID, progress: 3, granted_at, revoked_at: null }],
    { currentStreakWeeks },
  );
  return (await listBadges(db, 'user-1')).items[0].progress;
};

// 是否中斷看趨勢的目前持續週數（get_personal_records，依每週目標判斷，FR-TRD-06）
describe('listBadges 連續週數', () => {
  it('目前持續週數不為 0，照存的週數顯示', async () => {
    await expect(weeklyProgress(3)).resolves.toBe(3);
  });

  it('AC-TRD-12 目前持續週數為 0（例如上週沒達到每週目標），未取得的週數顯示 0', async () => {
    await expect(weeklyProgress(0)).resolves.toBe(0);
  });

  it('已取得的徽章不歸零', async () => {
    await expect(weeklyProgress(0, '2026-11-02T00:00:00Z')).resolves.toBe(3);
  });
});

const dailyProgress = async (lastDate: string, granted_at: string | null = null) => {
  const db = fakeDb(
    [badge(ID, { metric: 'active_days', threshold: 7 })],
    [{ badge_id: ID, progress: 3, granted_at, revoked_at: null }],
    { activities: [{ local_date: lastDate, timezone: 'Asia/Taipei' }] },
  );
  return (await listBadges(db, 'user-1')).items[0];
};

describe('listBadges 連續天數', () => {
  beforeEach(() => {
    // 台北時間 2026-12-09 12:00
    vi.useFakeTimers({ now: Date.parse('2026-12-09T04:00:00Z') });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('單位是天，昨天有紀錄時照存的天數顯示', async () => {
    await expect(dailyProgress('2026-12-08')).resolves.toMatchObject({
      progress: 3,
      target: 7,
      unit: 'days',
    });
  });

  it('昨天和今天都沒有紀錄，未取得的天數顯示 0', async () => {
    await expect(dailyProgress('2026-12-07')).resolves.toMatchObject({ progress: 0 });
  });

  it('已取得的徽章不歸零', async () => {
    await expect(dailyProgress('2026-11-01', '2026-11-02T00:00:00Z')).resolves.toMatchObject({
      progress: 3,
    });
  });
});

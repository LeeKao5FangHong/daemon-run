// #38 徽章判斷：save_badge_results 與紀錄端點串起來的行為（FR-BADGE-04、06、NFR-BADGE-02）。
// badges 不屬於任何使用者，這裡建立的徽章在結束時刪除；斷言只看這幾枚。
import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { evaluateBadges } from '../functions/_shared/badges.ts';
import { callEndpoint, createManualActivity, setActivityState } from './helpers/endpoint.ts';
import { callApi } from './helpers/api.ts';
import { addDays, insertProfile, insertRecord, mondayOf, taipeiToday } from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
let user: TestUser;
/** 累計運動 2 次 */
let twice: string;
/** 累計運動 60 分鐘 */
let hour: string;
/** 只有台北時間 2026-11-10 當天的期間限定 */
let oneDay: string;
/** 草稿狀態，判斷流程不會碰到，只給回復測試直接寫入 */
let draft: string;

async function insertBadge(
  metric: string,
  threshold: number,
  period?: { starts_at: string; ends_at: string },
  status = 'active',
): Promise<string> {
  const { data, error } = await admin
    .from('badges')
    .insert({
      name: `測試 ${metric} ${randomUUID().slice(0, 8)}`,
      description: '資料庫測試用',
      icon_url: 'https://example.com/badge.png',
      category: period ? 'limited' : 'count',
      rule: { metric, threshold },
      status,
      ...period,
    })
    .select('id')
    .single();
  if (error) throw error;
  return data.id as string;
}

beforeAll(async () => {
  user = await createTestUser();
  await insertProfile(user.id);
  twice = await insertBadge('activity_count', 2);
  hour = await insertBadge('duration', 60);
  oneDay = await insertBadge('activity_count', 1, {
    starts_at: '2026-11-10T00:00:00+08:00',
    ends_at: '2026-11-11T00:00:00+08:00',
  });
  draft = await insertBadge('activity_count', 1, undefined, 'draft');
});

afterAll(async () => {
  const created = [twice, hour, oneDay, draft].filter(Boolean);
  if (created.length > 0) {
    const { error } = await admin.from('badges').delete().in('id', created);
    if (error) throw error;
  }
  await user?.cleanup();
});

/** 建立一筆 30 分鐘的步行，回傳紀錄 id 與這次發放的測試徽章 */
async function walk(day: number) {
  const response = await callEndpoint<{ activityId: string; badges: { badgeId: string }[] }>(
    createManualActivity,
    user,
    { type: 'walk', startedAt: Date.UTC(2026, 10, day, 2), elapsedSec: 1800 },
  );
  expect(response.status).toBe(200);
  return {
    activityId: response.body.activityId,
    granted: response.body.badges
      .map((badge) => badge.badgeId)
      .filter((id) => id === twice || id === hour || id === oneDay)
      .toSorted(),
  };
}

async function owned(badgeId: string) {
  const { data, error } = await admin
    .from('user_badges')
    .select('progress, granted_at')
    .eq('user_id', user.id)
    .eq('badge_id', badgeId)
    .single();
  if (error) throw error;
  return { progress: Number(data.progress), grantedAt: data.granted_at as string | null };
}

async function grantLogs() {
  const { data, error } = await admin
    .from('badge_grant_logs')
    .select('badge_id, action, reason, activity_id')
    .eq('user_id', user.id)
    .in('badge_id', [twice, hour]);
  if (error) throw error;
  return data;
}

describe('badge evaluation', () => {
  let second: string;
  let grantedAt: string | null;

  it('未達標時只記進度', async () => {
    expect((await walk(2)).granted).toEqual([]);

    expect(await owned(twice)).toEqual({ progress: 1, grantedAt: null });
    expect(await owned(hour)).toEqual({ progress: 30, grantedAt: null });
    expect(await grantLogs()).toEqual([]);
  });

  it('AC-BADGE-02 一筆同時達成兩枚：都發放、留紀錄、只發一則通知', async () => {
    const result = await walk(3);
    second = result.activityId;

    expect(result.granted).toEqual([twice, hour].toSorted());
    grantedAt = (await owned(twice)).grantedAt;
    expect(grantedAt).not.toBeNull();
    expect(await grantLogs()).toEqual(
      expect.arrayContaining([
        { badge_id: twice, action: 'grant', reason: 'threshold_reached', activity_id: second },
        { badge_id: hour, action: 'grant', reason: 'threshold_reached', activity_id: second },
      ]),
    );
    const { data } = await admin
      .from('notifications')
      .select('link')
      .eq('user_id', user.id)
      .eq('type', 'badge_earned');
    expect(data).toEqual([{ link: '/badges' }]);
  });

  it('AC-BADGE-03 再新增一筆不重複發放', async () => {
    expect((await walk(4)).granted).toEqual([]);

    expect(await owned(twice)).toEqual({ progress: 3, grantedAt });
    expect(await grantLogs()).toHaveLength(2);
  });

  it('AC-BADGE-05 隱藏紀錄後進度下降，已取得的不收回', async () => {
    const { data } = await admin.from('activities').select('version').eq('id', second).single();
    const response = await callEndpoint(setActivityState, user, {
      activityId: second,
      action: 'hide',
      version: data!.version,
    });
    expect(response.status).toBe(200);

    expect(await owned(twice)).toEqual({ progress: 2, grantedAt });
    expect(await owned(hour)).toMatchObject({ progress: 60 });
  });

  it('期間限定徽章只認活動期間內的紀錄', async () => {
    expect((await walk(9)).granted).toEqual([]);
    expect((await walk(10)).granted).toEqual([oneDay]);
  });

  it('寫到一半失敗時整批回復：進度、取得時間、發放紀錄都不留下（FR-BADGE-06）', async () => {
    const { error } = await admin.rpc('save_badge_results', {
      p_user_id: user.id,
      p_activity_id: second,
      p_rows: [
        { badgeId: draft, progress: 1, reached: true },
        // 不存在的徽章：外鍵擋下第二列
        { badgeId: randomUUID(), progress: 1, reached: true },
      ],
    });

    expect(error?.code).toBe('23503');
    const badges = await admin.from('user_badges').select('badge_id').eq('badge_id', draft);
    expect(badges.data).toEqual([]);
    const logs = await admin.from('badge_grant_logs').select('badge_id').eq('badge_id', draft);
    expect(logs.data).toEqual([]);
  });

  it('前端的登入身分不能直接呼叫寫入函式', async () => {
    const before = await owned(twice);
    const { error } = await user.client.rpc('save_badge_results', {
      p_user_id: user.id,
      p_activity_id: second,
      p_rows: [{ badgeId: twice, progress: 999, reached: true }],
    });

    expect(error).not.toBeNull();
    expect(await owned(twice)).toEqual(before);
  });
});

describe('badge evaluation speed', () => {
  // 超過 PostgREST 單次 1000 筆，判斷時要分兩頁讀
  const RECORDS = 1200;
  let heavy: TestUser;
  let latest: string;

  beforeAll(async () => {
    heavy = await createTestUser();
    await insertProfile(heavy.id);
    const rows = Array.from({ length: RECORDS }, (_, index) => {
      const startedAt = new Date(Date.UTC(2023, 0, 1, 2) + index * 86_400_000);
      const endedAt = new Date(startedAt.getTime() + 1_800_000);
      return {
        user_id: heavy.id,
        type: 'walk',
        source: 'manual',
        title: '速度測試',
        started_at: startedAt.toISOString(),
        ended_at: endedAt.toISOString(),
        raw_started_at: startedAt.toISOString(),
        raw_ended_at: endedAt.toISOString(),
        timezone: 'Asia/Taipei',
        local_date: startedAt.toISOString().slice(0, 10),
        elapsed_sec: 1800,
        moving_sec: 1800,
        distance_m: 2000,
        kcal: 100,
        has_track: false,
      };
    });
    const { data, error } = await admin.from('activities').insert(rows).select('id');
    if (error) throw error;
    latest = data[0]!.id as string;
  });

  afterAll(async () => {
    await heavy?.cleanup();
  });

  it(`NFR-BADGE-01 累積 ${RECORDS} 筆紀錄時，2 秒內完成判斷與寫入`, async () => {
    const started = performance.now();
    const granted = await evaluateBadges(admin, heavy.id, latest);
    const elapsed = performance.now() - started;

    // evaluateBadges 出錯只回空陣列，先確認真的有判斷到
    expect(granted.map((grant) => grant.badgeId)).toEqual(expect.arrayContaining([twice, hour]));
    // 含本機到資料庫的連線時間，實際在伺服器上會更快
    expect(elapsed).toBeLessThan(2000);
  });
});

describe('weekly goal changes and streak badges (FR-TRD-06, FR-PROF-07)', () => {
  it('changing the weekly goal re-evaluates streak badge progress', async () => {
    const other = await createTestUser();
    const { data: badge, error } = await admin
      .from('badges')
      .insert({
        name: `測試連續 ${randomUUID().slice(0, 8)}`,
        description: '資料庫測試用',
        icon_url: 'https://example.com/badge.png',
        category: 'streak',
        rule: { metric: 'active_weeks', threshold: 5 },
        status: 'active',
      })
      .select('id')
      .single();
    if (error) throw error;
    try {
      await insertProfile(other.id);
      const thisMonday = mondayOf(taipeiToday());
      await insertRecord(other.id, { localDate: addDays(thisMonday, -7) });
      await insertRecord(other.id, { localDate: thisMonday });
      await evaluateBadges(admin, other.id, null);
      const progress = async () => {
        const { data, error: readError } = await admin
          .from('user_badges')
          .select('progress')
          .eq('user_id', other.id)
          .eq('badge_id', badge.id)
          .single();
        if (readError) throw readError;
        return Number(data.progress);
      };
      // 目標 1 天：上週與本週都達成
      expect(await progress()).toBe(2);

      // 第一次改目標，本週生效：本週只有 1 天，未達成但不算中斷
      const response = await callApi('PATCH /me/profile', {
        user: other,
        body: { weeklyGoalCount: 3 },
      });
      expect(response.status).toBe(200);
      expect(await progress()).toBe(1);
    } finally {
      await admin.from('badges').delete().eq('id', badge.id);
      await other.cleanup();
    }
  });
});

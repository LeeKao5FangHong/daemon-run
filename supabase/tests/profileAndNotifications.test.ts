// 個人資料（含每日目標與保留的每週目標變更紀錄）、通知、通知設定、徽章列表（spec api-endpoints）
import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { callApi } from './helpers/api.ts';
import { callEndpoint, createManualActivity } from './helpers/endpoint.ts';
import { insertProfile } from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
const csrf = { 'X-Requested-With': 'daemon-run' };
let user: TestUser;

beforeAll(async () => {
  user = await createTestUser();
  await insertProfile(user.id);
});

afterAll(async () => {
  await user?.cleanup();
});

interface Profile {
  nickname: string;
  gender: string | null;
  heightCm: number | null;
  weightKg: number;
  timezone: string;
  dailyGoalMinutes: number | null;
  weeklyGoalCount: number;
  pendingDailyGoal: { minutes: number | null; effectiveFrom: string } | null;
  pendingWeeklyGoal: { count: number; effectiveFrom: string } | null;
  isFirstDailyGoal: boolean;
  isFirstWeeklyGoal: boolean;
}

/** 台北時區本週的週一（YYYY-MM-DD），與 days 週前的週一 */
function taipeiMonday(weeksAgo = 0): string {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date());
  const date = new Date(`${today}T00:00:00Z`);
  const sinceMonday = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - sinceMonday - weeksAgo * 7);
  return date.toISOString().slice(0, 10);
}

async function storedProfile() {
  const { data, error } = await admin
    .from('profiles')
    .select('weekly_goal_count, daily_goal_minutes')
    .eq('id', user.id)
    .single();
  if (error) throw error;
  return data;
}

/** 台北時區的今天往後 days 天（YYYY-MM-DD） */
function taipeiDay(days = 0): string {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date());
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** 剛建立個人資料、從沒改過目標的使用者 */
async function withNewUser(run: (other: TestUser) => Promise<void>) {
  const other = await createTestUser();
  try {
    const { error } = await admin
      .from('profiles')
      .insert({ id: other.id, nickname: '新人', weight_kg: 60, timezone: 'Asia/Taipei' });
    if (error) throw error;
    await run(other);
  } finally {
    await other.cleanup();
  }
}

async function updateGoals(userId: string, goals: Record<string, number | null>) {
  const { error } = await admin.from('profiles').update(goals).eq('id', userId);
  if (error) throw error;
}

async function weeklyChanges(userId: string) {
  const { data, error } = await admin
    .from('weekly_goal_changes')
    .select('weekly_goal_count, effective_week_start')
    .eq('user_id', userId)
    .order('effective_week_start');
  if (error) throw error;
  return data;
}

async function dailyChanges(userId: string) {
  const { data, error } = await admin
    .from('daily_goal_changes')
    .select('daily_goal_minutes, effective_from')
    .eq('user_id', userId)
    .order('effective_from');
  if (error) throw error;
  return data;
}

describe('profile', () => {
  it('AC-PROF-01 a new nickname is returned at once', async () => {
    const updated = await callApi<Profile>('PATCH /me/profile', {
      user,
      body: { nickname: '小明' },
    });
    const read = await callApi<Profile>('GET /me/profile', { user });

    expect(updated.status).toBe(200);
    expect(updated.body.nickname).toBe('小明');
    expect(read.body.nickname).toBe('小明');
  });

  it('returns and updates gender and height without avatar or birth year', async () => {
    const updated = await callApi<Profile>('PATCH /me/profile', {
      user,
      body: { gender: 'male', heightCm: 180 },
    });

    expect(updated.body).toMatchObject({ gender: 'male', heightCm: 180 });
    expect(updated.body).not.toHaveProperty('hasAvatar');
    expect(updated.body).not.toHaveProperty('birthYear');
    const birthYear = await callApi('PATCH /me/profile', { user, body: { birthYear: 1990 } });
    expect(birthYear).toMatchObject({ status: 400, body: { error: { code: 'invalid_request' } } });
  });

  it('AC-PROF-02 a weight change affects only later records', async () => {
    const run = { type: 'run', startedAt: Date.parse('2026-11-02T02:00:00Z'), elapsedSec: 1800 };
    const earlier = await callEndpoint<{ activityId: string; kcal: number }>(
      createManualActivity,
      user,
      run,
    );

    await callApi('PATCH /me/profile', { user, body: { weightKg: 65 } });
    const later = await callEndpoint<{ activityId: string }>(createManualActivity, user, {
      ...run,
      startedAt: Date.parse('2026-11-03T02:00:00Z'),
    });

    const snapshots = await admin
      .from('effort_snapshots')
      .select('activity_id, weight_kg_used')
      .in('activity_id', [earlier.body.activityId, later.body.activityId]);
    const weightOf = (id: string) =>
      snapshots.data!.find((row) => row.activity_id === id)!.weight_kg_used;
    expect(weightOf(earlier.body.activityId)).toBe(60);
    expect(weightOf(later.body.activityId)).toBe(65);
    const { data } = await admin
      .from('activities')
      .select('kcal')
      .eq('id', earlier.body.activityId)
      .single();
    expect(data?.kcal).toBe(earlier.body.kcal);
  });

  it('AC-PROF-03 a weight of 0 or 500 or a height of 300 is rejected', async () => {
    await callApi('PATCH /me/profile', { user, body: { heightCm: 170 } });
    const before = (await callApi<Profile>('GET /me/profile', { user })).body;

    for (const body of [{ weightKg: 0 }, { weightKg: 500 }, { heightCm: 300 }]) {
      const response = await callApi('PATCH /me/profile', { user, body });
      expect(response).toMatchObject({ status: 400, body: { error: { code: 'invalid_request' } } });
    }
    const after = (await callApi<Profile>('GET /me/profile', { user })).body;
    expect(after.weightKg).toBe(before.weightKg);
    expect(after.heightCm).toBe(170);
  });

  it('AC-PROF-06 AC-PROF-07 a new user has no daily goal and weekly goal 1; the first daily goal is in effect at once', async () => {
    await withNewUser(async (other) => {
      const before = await callApi<Profile>('GET /me/profile', { user: other });
      expect(before.body).toMatchObject({
        dailyGoalMinutes: null,
        weeklyGoalCount: 1,
        pendingDailyGoal: null,
        pendingWeeklyGoal: null,
        isFirstDailyGoal: true,
        isFirstWeeklyGoal: true,
      });

      const updated = await callApi<Profile>('PATCH /me/profile', {
        user: other,
        body: { dailyGoalMinutes: 30 },
      });
      const after = await callApi<Profile>('GET /me/profile', { user: other });

      expect(updated).toMatchObject({
        status: 200,
        // 設過一次之後就不是第一次；每週目標還沒改過
        body: {
          dailyGoalMinutes: 30,
          pendingDailyGoal: null,
          isFirstDailyGoal: false,
          isFirstWeeklyGoal: true,
        },
      });
      expect(after.body.dailyGoalMinutes).toBe(30);
    });
  });

  it('AC-PROF-05 AC-PROF-10 AC-PROF-11 later daily goal changes are pending until tomorrow', async () => {
    await withNewUser(async (other) => {
      await callApi('PATCH /me/profile', { user: other, body: { dailyGoalMinutes: 30 } });

      const changed = await callApi<Profile>('PATCH /me/profile', {
        user: other,
        body: { dailyGoalMinutes: 45 },
      });
      expect(changed.body).toMatchObject({
        dailyGoalMinutes: 30,
        pendingDailyGoal: { minutes: 45, effectiveFrom: taipeiDay(1) },
      });

      const replaced = await callApi<Profile>('PATCH /me/profile', {
        user: other,
        body: { dailyGoalMinutes: 60 },
      });
      expect(replaced.body.pendingDailyGoal).toEqual({ minutes: 60, effectiveFrom: taipeiDay(1) });

      const cancelled = await callApi<Profile>('PATCH /me/profile', {
        user: other,
        body: { dailyGoalMinutes: null },
      });
      expect(cancelled.body).toMatchObject({
        dailyGoalMinutes: 30,
        pendingDailyGoal: { minutes: null, effectiveFrom: taipeiDay(1) },
      });
    });
  });

  it('AC-PROF-12 setting the daily goal again after a cancellation is pending until tomorrow', async () => {
    await withNewUser(async (other) => {
      const { error } = await admin.from('daily_goal_changes').insert([
        { user_id: other.id, daily_goal_minutes: 30, effective_from: '2026-01-01' },
        { user_id: other.id, daily_goal_minutes: null, effective_from: '2026-01-02' },
      ]);
      if (error) throw error;

      const updated = await callApi<Profile>('PATCH /me/profile', {
        user: other,
        body: { dailyGoalMinutes: 20 },
      });

      expect(updated.body).toMatchObject({
        dailyGoalMinutes: null,
        pendingDailyGoal: { minutes: 20, effectiveFrom: taipeiDay(1) },
      });
    });
  });

  it('AC-PROF-08 AC-PROF-09 the first weekly goal change is in effect at once, later ones from next Monday', async () => {
    await withNewUser(async (other) => {
      const first = await callApi<Profile>('PATCH /me/profile', {
        user: other,
        body: { weeklyGoalCount: 3 },
      });
      expect(first).toMatchObject({
        status: 200,
        body: { weeklyGoalCount: 3, pendingWeeklyGoal: null },
      });

      const later = await callApi<Profile>('PATCH /me/profile', {
        user: other,
        body: { weeklyGoalCount: 5 },
      });
      const read = await callApi<Profile>('GET /me/profile', { user: other });

      expect(later.body).toMatchObject({
        weeklyGoalCount: 3,
        pendingWeeklyGoal: { count: 5, effectiveFrom: taipeiMonday(-1) },
      });
      expect(read.body).toMatchObject(later.body);
    });
  });

  it('invalid daily and weekly goals are rejected and nothing changes', async () => {
    await withNewUser(async (other) => {
      await callApi('PATCH /me/profile', {
        user: other,
        body: { dailyGoalMinutes: 30, weeklyGoalCount: 3 },
      });
      const before = {
        profile: await callApi<Profile>('GET /me/profile', { user: other }),
        weekly: await weeklyChanges(other.id),
        daily: await dailyChanges(other.id),
      };

      const invalid = [
        { dailyGoalMinutes: 0 },
        { dailyGoalMinutes: 32 },
        { dailyGoalMinutes: 185 },
        { weeklyGoalCount: 0 },
        { weeklyGoalCount: 8 },
        { weeklyGoalCount: 2.5 },
      ];
      for (const body of invalid) {
        const response = await callApi('PATCH /me/profile', { user: other, body });
        expect(response, JSON.stringify(body)).toMatchObject({
          status: 400,
          body: { error: { code: 'invalid_request' } },
        });
      }

      expect(await callApi<Profile>('GET /me/profile', { user: other })).toEqual(before.profile);
      expect(await weeklyChanges(other.id)).toEqual(before.weekly);
      expect(await dailyChanges(other.id)).toEqual(before.daily);
    });
  });

  it('the range ends of the daily goal can be saved', async () => {
    await withNewUser(async (other) => {
      for (const value of [5, 180]) {
        const saved = await callApi('PATCH /me/profile', {
          user: other,
          body: { dailyGoalMinutes: value },
        });
        expect(saved.status, String(value)).toBe(200);
        const { data } = await admin
          .from('profiles')
          .select('daily_goal_minutes')
          .eq('id', other.id)
          .single();
        expect(data?.daily_goal_minutes).toBe(value);
      }
    });
  });

  it('AC-PROF-06 a new profile starts without a daily goal', async () => {
    const other = await createTestUser();
    try {
      // 新增時不指定每日目標
      await insertProfile(other.id);
      const { data, error } = await admin
        .from('profiles')
        .select('daily_goal_minutes')
        .eq('id', other.id)
        .single();

      expect(error).toBeNull();
      expect(data).toEqual({ daily_goal_minutes: null });
    } finally {
      await other.cleanup();
    }
  });

  it('AC-PROF-06 the database rejects a daily goal outside 5–180 or not a multiple of 5', async () => {
    await admin.from('profiles').update({ daily_goal_minutes: 30 }).eq('id', user.id);

    for (const value of [0, 32, 185]) {
      const { error } = await admin
        .from('profiles')
        .update({ daily_goal_minutes: value })
        .eq('id', user.id);
      expect(error?.code, String(value)).toBe('23514');
    }
    expect((await storedProfile()).daily_goal_minutes).toBe(30);

    for (const value of [5, 180, null]) {
      const { error } = await admin
        .from('profiles')
        .update({ daily_goal_minutes: value })
        .eq('id', user.id);
      expect(error, String(value)).toBeNull();
    }
  });

  it('the daily goal can be updated with frontend credentials only on the own row', async () => {
    const other = await createTestUser();
    try {
      await insertProfile(other.id);
      const own = await user.client
        .from('profiles')
        .update({ daily_goal_minutes: 60 })
        .eq('id', user.id)
        .select('daily_goal_minutes');
      expect(own.error).toBeNull();
      expect(own.data).toEqual([{ daily_goal_minutes: 60 }]);

      const others = await user.client
        .from('profiles')
        .update({ daily_goal_minutes: 60 })
        .eq('id', other.id)
        .select('daily_goal_minutes');
      expect(others.error).toBeNull();
      expect(others.data).toHaveLength(0);
      expect(
        (await admin.from('profiles').select('daily_goal_minutes').eq('id', other.id).single())
          .data,
      ).toEqual({ daily_goal_minutes: null });
    } finally {
      await other.cleanup();
    }
  });

  it('the retained weekly goal week starts on the Monday in the user time zone', async () => {
    // 規格範例的日期：2026-12-08 在本週一 2026-12-07 之後；2026-11-30 那週的週一是 2026-11-30
    const cases: [string, string, string][] = [
      ['2026-12-08T10:00:00+08:00', 'Asia/Taipei', '2026-12-07'],
      ['2026-11-30T09:00:00+08:00', 'Asia/Taipei', '2026-11-30'],
      // 台北週一 00:30 在 UTC 還是週日：依使用者時區算，仍是 2026-12-07 那週
      ['2026-12-07T00:30:00+08:00', 'Asia/Taipei', '2026-12-07'],
      ['2026-12-07T00:30:00+08:00', 'UTC', '2026-11-30'],
    ];
    for (const [at, timezone, monday] of cases) {
      const { data, error } = await admin.rpc('weekly_goal_week_start', {
        p_timezone: timezone,
        p_at: at,
      });
      expect(error).toBeNull();
      expect(data, `${at} ${timezone}`).toBe(monday);
    }
  });

  it('rejects a time zone that is not an IANA name', async () => {
    const response = await callApi('PATCH /me/profile', { user, body: { timezone: 'Mars/Base' } });

    expect(response).toMatchObject({ status: 400, body: { error: { code: 'invalid_request' } } });
  });
});

async function insertNotifications(count: number): Promise<string[]> {
  const rows = Array.from({ length: count }, (_, i) => ({
    user_id: user.id,
    type: 'personal_record',
    channels: ['in_app'],
    title: `通知 ${i}`,
    body: '新的個人紀錄',
    link: '/activities/x',
  }));
  const { data, error } = await admin.from('notifications').insert(rows).select('id');
  if (error) throw error;
  return data.map((row) => row.id);
}

async function unreadCount(): Promise<number> {
  const response = await callApi<{ unreadCount: number }>('GET /notifications', { user });
  return response.body.unreadCount;
}

describe('goal changes take effect by period (FR-PROF-06..08)', () => {
  it('AC-PROF-07 a new profile has weekly goal 1 and no goal changes', async () => {
    await withNewUser(async (other) => {
      const { data, error } = await admin
        .from('profiles')
        .select('weekly_goal_count, daily_goal_minutes')
        .eq('id', other.id)
        .single();
      if (error) throw error;
      expect(data).toEqual({ weekly_goal_count: 1, daily_goal_minutes: null });
      expect(await weeklyChanges(other.id)).toEqual([]);
      expect(await dailyChanges(other.id)).toEqual([]);
    });
  });

  it('AC-PROF-08 AC-PROF-09 the first weekly change takes effect this week, later ones next Monday', async () => {
    await withNewUser(async (other) => {
      await updateGoals(other.id, { weekly_goal_count: 3 });
      expect(await weeklyChanges(other.id)).toEqual([
        { weekly_goal_count: 3, effective_week_start: taipeiMonday() },
      ]);

      await updateGoals(other.id, { weekly_goal_count: 5 });
      // 生效前再改，以最後一次為準
      await updateGoals(other.id, { weekly_goal_count: 6 });
      expect(await weeklyChanges(other.id)).toEqual([
        { weekly_goal_count: 3, effective_week_start: taipeiMonday() },
        { weekly_goal_count: 6, effective_week_start: taipeiMonday(-1) },
      ]);
    });
  });

  it('AC-PROF-06 AC-PROF-05 AC-PROF-11 the first daily goal takes effect today, later ones tomorrow', async () => {
    await withNewUser(async (other) => {
      await updateGoals(other.id, { daily_goal_minutes: 30 });
      expect(await dailyChanges(other.id)).toEqual([
        { daily_goal_minutes: 30, effective_from: taipeiDay() },
      ]);

      await updateGoals(other.id, { daily_goal_minutes: 45 });
      await updateGoals(other.id, { daily_goal_minutes: 60 });
      expect(await dailyChanges(other.id)).toEqual([
        { daily_goal_minutes: 30, effective_from: taipeiDay() },
        { daily_goal_minutes: 60, effective_from: taipeiDay(1) },
      ]);
    });
  });

  it('AC-PROF-10 AC-PROF-12 cancelling and setting again both take effect tomorrow', async () => {
    await withNewUser(async (other) => {
      // 很久以前設定、後來取消並已生效
      const { error } = await admin.from('daily_goal_changes').insert([
        { user_id: other.id, daily_goal_minutes: 30, effective_from: '2026-01-01' },
        { user_id: other.id, daily_goal_minutes: null, effective_from: '2026-01-02' },
      ]);
      if (error) throw error;

      await updateGoals(other.id, { daily_goal_minutes: 20 });
      expect((await dailyChanges(other.id)).at(-1)).toEqual({
        daily_goal_minutes: 20,
        effective_from: taipeiDay(1),
      });

      await updateGoals(other.id, { daily_goal_minutes: null });
      expect((await dailyChanges(other.id)).at(-1)).toEqual({
        daily_goal_minutes: null,
        effective_from: taipeiDay(1),
      });
    });
  });

  it('saving the same weekly goal again records nothing', async () => {
    await withNewUser(async (other) => {
      await updateGoals(other.id, { weekly_goal_count: 1 });
      expect(await weeklyChanges(other.id)).toEqual([]);
    });
  });

  it('another user cannot read my goal changes', async () => {
    await withNewUser(async (other) => {
      await updateGoals(other.id, { weekly_goal_count: 3, daily_goal_minutes: 30 });
      for (const table of ['weekly_goal_changes', 'daily_goal_changes']) {
        const { data, error } = await user.client.from(table).select('id').eq('user_id', other.id);
        expect(error).toBeNull();
        expect(data, table).toEqual([]);
      }
    });
  });
});

describe('notifications', () => {
  it('AC-NOTI-02 reading a notification marks it read', async () => {
    const [id] = await insertNotifications(1);
    const before = await unreadCount();

    const response = await callApi(`POST /notifications/${id}/read`, { user });

    expect(response.status).toBe(204);
    expect(await unreadCount()).toBe(before - 1);
    const list = await callApi<{ items: { id: string; readAt: number | null }[] }>(
      'GET /notifications',
      { user },
    );
    expect(list.body.items.find((item) => item.id === id)?.readAt).not.toBeNull();
  });

  it('AC-NOTI-03 marking all as read clears the count', async () => {
    await insertNotifications(3);
    expect(await unreadCount()).toBeGreaterThanOrEqual(3);

    const response = await callApi('POST /notifications/read-all', { user });

    expect(response.status).toBe(204);
    expect(await unreadCount()).toBe(0);
  });

  it('AC-NOTI-05 account security notifications cannot be turned off', async () => {
    const response = await callApi<{ typePrefs: Record<string, { enabled: boolean }> }>(
      'PUT /me/notification-prefs',
      {
        user,
        body: {
          typePrefs: {
            account_security: { enabled: false, channels: [] },
            weekly_summary: { enabled: true, channels: ['in_app'] },
          },
          quietStart: '22:00',
          quietEnd: '07:00',
          workoutReminders: [{ weekday: 1, time: '06:30' }],
        },
      },
    );

    expect(response.status).toBe(200);
    expect(response.body.typePrefs.account_security).toEqual({
      enabled: true,
      channels: ['in_app', 'email'],
    });
    const read = await callApi<{ typePrefs: Record<string, unknown>; quietStart: string }>(
      'GET /me/notification-prefs',
      { user },
    );
    expect(read.body.typePrefs.account_security).toEqual({
      enabled: true,
      channels: ['in_app', 'email'],
    });
    expect(read.body.quietStart).toBe('22:00');
  });

  it('AC-NOTI-18 gem purchase notifications cannot be turned off', async () => {
    const response = await callApi<{ typePrefs: Record<string, unknown> }>(
      'PUT /me/notification-prefs',
      {
        user,
        body: {
          typePrefs: { gem_purchase: { enabled: false, channels: [] } },
          quietStart: '22:00',
          quietEnd: '08:00',
          workoutReminders: [],
        },
      },
    );

    expect(response.status).toBe(200);
    expect(response.body.typePrefs.gem_purchase).toEqual({ enabled: true, channels: ['in_app'] });
    const read = await callApi<{ typePrefs: Record<string, unknown> }>(
      'GET /me/notification-prefs',
      { user },
    );
    expect(read.body.typePrefs.gem_purchase).toEqual({ enabled: true, channels: ['in_app'] });
  });

  it('AC-NOTI-08 a 91 day old or not yet due notification is not listed or counted', async () => {
    const day = 24 * 60 * 60 * 1000;
    const base = { user_id: user.id, type: 'personal_record', channels: ['in_app'], body: '-' };
    const now = new Date().toISOString();
    const { data, error } = await admin
      .from('notifications')
      .insert([
        {
          ...base,
          title: '過期',
          created_at: new Date(Date.now() - 91 * day).toISOString(),
          scheduled_at: null,
        },
        {
          ...base,
          title: '未到時間',
          created_at: now,
          scheduled_at: new Date(Date.now() + day).toISOString(),
        },
      ])
      .select('id');
    if (error) throw error;
    const hidden = data.map((row) => row.id);
    await callApi('POST /notifications/read-all', { user });

    const list = await callApi<{ items: { id: string }[]; unreadCount: number }>(
      'GET /notifications',
      { user },
    );
    const rows = await admin.from('notifications').select('read_at').in('id', hidden);

    expect(list.body.items.filter((item) => hidden.includes(item.id))).toEqual([]);
    expect(list.body.unreadCount).toBe(0);
    expect(rows.data?.map((row) => row.read_at)).toEqual([null, null]);
  });

  it('a user who never saved settings gets the default quiet hours', async () => {
    const other = await createTestUser();
    try {
      const response = await callApi('GET /me/notification-prefs', { user: other });
      expect(response.body).toMatchObject({ quietStart: '22:00', quietEnd: '08:00' });
    } finally {
      await other.cleanup();
    }
  });

  it('another user cannot mark my notification as read', async () => {
    const [id] = await insertNotifications(1);
    const other = await createTestUser();
    try {
      const response = await callApi(`POST /notifications/${id}/read`, { user: other });
      expect(response).toMatchObject({ status: 404, body: { error: { code: 'not_found' } } });
    } finally {
      await other.cleanup();
    }
  });
});

describe('badges', () => {
  const badgeIds: string[] = [];

  afterAll(async () => {
    // badges 不屬於任何帳號，要自己刪除
    if (badgeIds.length > 0) await admin.from('badges').delete().in('id', badgeIds);
  });

  it('earned and unearned badges are returned with their earned time', async () => {
    const tag = randomUUID().slice(0, 8);
    const { data, error } = await admin
      .from('badges')
      .insert(
        ['active', 'active', 'draft'].map((status, i) => ({
          name: `測試徽章 ${tag} ${i}`,
          description: '測試用',
          icon_url: '/badges/test.svg',
          category: 'count',
          rule: {},
          status,
        })),
      )
      .select('id');
    if (error) throw error;
    badgeIds.push(...data.map((row) => row.id));
    const [earned, unearned, draft] = badgeIds as [string, string, string];
    await admin.from('user_badges').insert({
      user_id: user.id,
      badge_id: earned,
      progress: 100,
      granted_at: new Date().toISOString(),
    });

    const response = await callApi<{ items: { id: string; earnedAt: number | null }[] }>(
      `GET /badges?q=${encodeURIComponent(tag)}`,
      { user, headers: csrf },
    );

    expect(response.status).toBe(200);
    const byId = new Map(response.body.items.map((item) => [item.id, item]));
    expect(byId.get(earned)?.earnedAt).toBeGreaterThan(0);
    expect(byId.get(unearned)?.earnedAt).toBeNull();
    expect(byId.has(draft)).toBe(false);
  });
});

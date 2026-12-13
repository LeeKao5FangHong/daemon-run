// 6.7：趨勢與個人紀錄的查詢函式。每個情境用自己的測試帳號，避免資料互相影響。
import { afterAll, describe, expect, it } from 'vitest';

import { callApi } from './helpers/api.ts';
import { addDays, insertProfile, insertRecord, mondayOf, taipeiToday } from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
const users: TestUser[] = [];

async function newUser(weeklyGoalCount = 3): Promise<TestUser> {
  const user = await createTestUser();
  users.push(user);
  await insertProfile(user.id, weeklyGoalCount);
  return user;
}

afterAll(async () => {
  for (const user of users) await user.cleanup();
});

/** 11.2：趨勢改走 /api/v1/trends；保留原本的函式名稱與參數，讓情境寫法不變 */
async function rpc<T>(
  user: TestUser,
  name: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  const routes: Record<string, string> = {
    get_trend_summary: `GET /trends/summary?period=${String(args.p_period)}&anchorDate=${String(args.p_anchor_date)}`,
    get_weekly_kcal: `GET /trends/weekly-kcal?from=${String(args.p_from_date)}&to=${String(args.p_to_date)}`,
    get_personal_records: 'GET /trends/personal-records',
  };
  const response = await callApi<Record<string, unknown>>(routes[name]!, { user });
  if (response.status !== 200) throw new Error(`${name}: ${JSON.stringify(response.body)}`);
  return (name === 'get_weekly_kcal' ? response.body.weeks : response.body) as T;
}

interface PeriodTotals {
  from: string;
  to: string;
  kcal: number;
  movingSec: number;
  activityCount: number;
  activeDays: number;
  distanceMByType: Record<string, number>;
}

describe('trend summary', () => {
  it('AC-TRD-01 weekly totals compare with last week', async () => {
    const user = await newUser();
    for (const localDate of [
      '2026-11-16',
      '2026-11-17',
      '2026-11-18',
      '2026-11-10',
      '2026-11-12',
    ]) {
      await insertRecord(user.id, { localDate, distanceM: 5000 });
    }

    const summary = await rpc<{ current: PeriodTotals; previous: PeriodTotals }>(
      user,
      'get_trend_summary',
      { p_period: 'week', p_anchor_date: '2026-11-18' },
    );

    expect(summary.current).toEqual({
      from: '2026-11-16',
      to: '2026-11-22',
      // 跑步 5 km、30 分鐘（10 km/h，MET 9.8）：每筆 294 大卡
      kcal: 882,
      movingSec: 5400,
      activityCount: 3,
      activeDays: 3,
      distanceMByType: { run: 15000 },
    });
    expect(summary.previous).toMatchObject({
      from: '2026-11-09',
      to: '2026-11-15',
      kcal: 588,
      activityCount: 2,
      activeDays: 2,
    });
  });

  it('AC-TRD-02 monthly totals compare with last month', async () => {
    const user = await newUser();
    await insertRecord(user.id, { localDate: '2026-11-03', distanceM: 4000 });
    await insertRecord(user.id, {
      localDate: '2026-11-03',
      startOffsetMin: 60,
      type: 'walk',
      distanceM: 2000,
    });
    await insertRecord(user.id, { localDate: '2026-11-28', distanceM: 6000 });
    await insertRecord(user.id, { localDate: '2026-10-20', distanceM: 5000 });

    const summary = await rpc<{ current: PeriodTotals; previous: PeriodTotals }>(
      user,
      'get_trend_summary',
      { p_period: 'month', p_anchor_date: '2026-11-18' },
    );

    expect(summary.current).toEqual({
      from: '2026-11-01',
      to: '2026-11-30',
      // 跑步 8 km/h 240 + 健走 4 km/h 90 + 跑步 12 km/h 345
      kcal: 675,
      movingSec: 5400,
      activityCount: 3,
      activeDays: 2,
      distanceMByType: { run: 10000, walk: 2000 },
    });
    expect(summary.previous).toMatchObject({
      from: '2026-10-01',
      to: '2026-10-31',
      kcal: 294,
      activityCount: 1,
    });
  });

  it('FR-TRD-07 yearly totals compare with last year', async () => {
    const user = await newUser();
    for (const localDate of [
      '2026-01-01',
      '2026-12-31',
      '2025-12-31',
      '2025-01-01',
      '2024-12-31',
    ]) {
      await insertRecord(user.id, { localDate, distanceM: 5000 });
    }

    const summary = await rpc<{ current: PeriodTotals; previous: PeriodTotals }>(
      user,
      'get_trend_summary',
      { p_period: 'year', p_anchor_date: '2026-06-15' },
    );

    // 年依 local_date 的曆年切分；2024-12-31 不在兩期之內
    expect(summary.current).toEqual({
      from: '2026-01-01',
      to: '2026-12-31',
      kcal: 588,
      movingSec: 3600,
      activityCount: 2,
      activeDays: 2,
      distanceMByType: { run: 10000 },
    });
    expect(summary.previous).toMatchObject({
      from: '2025-01-01',
      to: '2025-12-31',
      kcal: 588,
      activityCount: 2,
      activeDays: 2,
    });
  });

  it("AC-TRD-03 one week's kcal by type", async () => {
    const user = await newUser();
    await insertRecord(user.id, { localDate: '2026-11-16' });
    await insertRecord(user.id, { localDate: '2026-11-18', type: 'walk', elapsedSec: 1200 });
    await insertRecord(user.id, { localDate: '2026-11-11', type: 'ride' });

    const weeks = await rpc<unknown[]>(user, 'get_weekly_kcal', {
      p_from_date: '2026-11-09',
      p_to_date: '2026-11-22',
    });

    expect(weeks).toEqual([
      // 沒有距離時以最低速度區間計算：跑步 MET 8.0、健走 3.0、自行車 4.0（FR-KCAL-04）
      { weekStart: '2026-11-09', kcalByType: { ride: 120 }, totalKcal: 120 },
      { weekStart: '2026-11-16', kcalByType: { run: 240, walk: 60 }, totalKcal: 300 },
    ]);
  });
});

interface PersonalRecords {
  longestDistance: { activityId: string; value: number } | null;
  longestDuration: { activityId: string; value: number } | null;
  largestAscent: { activityId: string; value: number } | null;
  fastest5kRun: { activityId: string; value: number } | null;
  currentStreakWeeks: number;
  longestStreakWeeks: number;
}

describe('personal records', () => {
  it('AC-TRD-05 hiding the 12 km record falls back to 10 km', async () => {
    const user = await newUser();
    const longest = await insertRecord(user.id, { localDate: '2026-11-16', distanceM: 12000 });
    const second = await insertRecord(user.id, { localDate: '2026-11-17', distanceM: 10000 });

    const before = await rpc<PersonalRecords>(user, 'get_personal_records');
    expect(before.longestDistance).toEqual({ activityId: longest, value: 12000 });

    const { error } = await admin.from('activities').update({ hidden: true }).eq('id', longest);
    if (error) throw error;
    const after = await rpc<PersonalRecords>(user, 'get_personal_records');

    expect(after.longestDistance).toEqual({ activityId: second, value: 10000 });
  });

  it('AC-TRD-06 four completed weeks count as a streak of 4', async () => {
    const user = await newUser(3);
    const thisMonday = mondayOf(taipeiToday());
    for (const weeksAgo of [4, 3, 2, 1]) {
      for (let day = 0; day < 3; day += 1) {
        await insertRecord(user.id, { localDate: addDays(thisMonday, -7 * weeksAgo + day) });
      }
    }
    await insertRecord(user.id, { localDate: thisMonday });

    const records = await rpc<PersonalRecords>(user, 'get_personal_records');

    expect(records.currentStreakWeeks).toBe(4);
    expect(records.longestStreakWeeks).toBe(4);
  });

  it('AC-TRD-07 a missed week resets the current streak', async () => {
    const user = await newUser(3);
    const thisMonday = mondayOf(taipeiToday());
    for (const weeksAgo of [5, 4, 3, 2]) {
      for (let day = 0; day < 3; day += 1) {
        await insertRecord(user.id, { localDate: addDays(thisMonday, -7 * weeksAgo + day) });
      }
    }
    await insertRecord(user.id, { localDate: addDays(thisMonday, -7) });
    await insertRecord(user.id, { localDate: addDays(thisMonday, -6) });

    const records = await rpc<PersonalRecords>(user, 'get_personal_records');

    expect(records.currentStreakWeeks).toBe(0);
    expect(records.longestStreakWeeks).toBe(4);
  });

  it('returns the other personal records and nothing for another account', async () => {
    const user = await newUser();
    const other = await newUser();
    const run = await insertRecord(user.id, {
      localDate: '2026-11-16',
      distanceM: 6000,
      elapsedSec: 1800,
      ascentM: 40,
    });
    const long = await insertRecord(user.id, {
      localDate: '2026-11-17',
      type: 'walk',
      elapsedSec: 3600,
    });

    const records = await rpc<PersonalRecords>(user, 'get_personal_records');
    const otherRecords = await rpc<PersonalRecords>(other, 'get_personal_records');

    expect(records).toMatchObject({
      longestDuration: { activityId: long, value: 3600 },
      largestAscent: { activityId: run, value: 40 },
      fastest5kRun: { activityId: run, value: 1500 },
    });
    expect(otherRecords.longestDistance).toBeNull();
  });
});

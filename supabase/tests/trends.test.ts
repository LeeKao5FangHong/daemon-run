// 6.7：趨勢與個人紀錄的查詢函式。每個情境用自己的測試帳號，避免資料互相影響。
import { afterAll, describe, expect, it } from 'vitest';

import { callApi } from './helpers/api.ts';
import { addDays, insertProfile, insertRecord, mondayOf, taipeiToday } from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
const users: TestUser[] = [];

async function newUser(weeklyGoalCount = 1): Promise<TestUser> {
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
  activityCountByType: Record<string, number>;
}

describe('trend summary', () => {
  it('AC-TRD-01 an ended week compares with the whole previous week', async () => {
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
      activityCountByType: { run: 3 },
    });
    expect(summary.previous).toMatchObject({
      from: '2026-11-09',
      to: '2026-11-15',
      kcal: 588,
      activityCount: 2,
      activeDays: 2,
    });
  });

  it('AC-TRD-02 an ended month compares with the whole previous month', async () => {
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
      activityCountByType: { run: 2, walk: 1 },
    });
    expect(summary.previous).toMatchObject({
      from: '2026-10-01',
      to: '2026-10-31',
      kcal: 294,
      activityCount: 1,
    });
  });

  it('AC-TRD-11 an ended year compares with the whole previous year', async () => {
    const user = await newUser();
    for (const localDate of [
      '2025-01-01',
      '2025-12-31',
      '2024-12-31',
      '2024-01-01',
      '2023-12-31',
    ]) {
      await insertRecord(user.id, { localDate, distanceM: 5000 });
    }

    const summary = await rpc<{ current: PeriodTotals; previous: PeriodTotals }>(
      user,
      'get_trend_summary',
      { p_period: 'year', p_anchor_date: '2025-06-15' },
    );

    // 已結束的年整期對整期；2023-12-31 不在兩期之內
    expect(summary.current).toEqual({
      from: '2025-01-01',
      to: '2025-12-31',
      kcal: 588,
      movingSec: 3600,
      activityCount: 2,
      activeDays: 2,
      distanceMByType: { run: 10000 },
      activityCountByType: { run: 2 },
    });
    expect(summary.previous).toMatchObject({
      from: '2024-01-01',
      to: '2024-12-31',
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

  /** weeksAgo 週前那一週，從週一起連續 days 天各一筆 */
  async function recordDays(userId: string, weeksAgo: number, days: number) {
    const thisMonday = mondayOf(taipeiToday());
    for (let day = 0; day < days; day += 1) {
      await insertRecord(userId, { localDate: addDays(thisMonday, -7 * weeksAgo + day) });
    }
  }

  it('AC-TRD-06 four weeks with the default goal of 1 day count as 4', async () => {
    const user = await newUser();
    for (const weeksAgo of [4, 3, 2, 1]) await recordDays(user.id, weeksAgo, 1);

    const records = await rpc<PersonalRecords>(user, 'get_personal_records');

    expect(records.currentStreakWeeks).toBe(4);
    expect(records.longestStreakWeeks).toBe(4);
  });

  it('AC-TRD-07 a week without records resets the current streak', async () => {
    const user = await newUser();
    for (const weeksAgo of [5, 4, 3, 2]) await recordDays(user.id, weeksAgo, 1);

    const records = await rpc<PersonalRecords>(user, 'get_personal_records');

    expect(records.currentStreakWeeks).toBe(0);
    expect(records.longestStreakWeeks).toBe(4);
  });

  it('AC-TRD-10 changing the goal this week keeps earlier weeks judged by their goal', async () => {
    const user = await newUser(3);
    for (const weeksAgo of [3, 2, 1]) await recordDays(user.id, weeksAgo, 3);
    const { error } = await admin.from('weekly_goal_changes').insert({
      user_id: user.id,
      weekly_goal_count: 4,
      effective_week_start: mondayOf(taipeiToday()),
    });
    if (error) throw error;
    // profiles 存的是最後一次儲存的值；判斷過去的週不能看它
    const { error: updateError } = await admin
      .from('profiles')
      .update({ weekly_goal_count: 4 })
      .eq('id', user.id);
    if (updateError) throw updateError;

    const records = await rpc<PersonalRecords>(user, 'get_personal_records');

    expect(records.currentStreakWeeks).toBe(3);
  });

  it('AC-TRD-12 a week below its goal breaks the streak', async () => {
    const user = await newUser(3);
    await recordDays(user.id, 3, 3);
    await recordDays(user.id, 2, 3);
    await recordDays(user.id, 1, 2);

    const records = await rpc<PersonalRecords>(user, 'get_personal_records');

    expect(records.currentStreakWeeks).toBe(0);
    expect(records.longestStreakWeeks).toBe(2);
  });

  it('FR-TRD-06 several records on one day count as one day', async () => {
    const user = await newUser(3);
    const lastMonday = addDays(mondayOf(taipeiToday()), -7);
    for (let i = 0; i < 3; i += 1) await insertRecord(user.id, { localDate: lastMonday });

    const records = await rpc<PersonalRecords>(user, 'get_personal_records');

    expect(records.currentStreakWeeks).toBe(0);
    expect(records.longestStreakWeeks).toBe(0);
  });

  it('AC-TRD-09 fastest 5 km is 30:00 from a 10 km / 60 min run; a 4 km run is not counted', async () => {
    const user = await newUser();
    const tenK = await insertRecord(user.id, {
      localDate: '2026-11-16',
      distanceM: 10_000,
      elapsedSec: 3600,
    });
    // 4 km 用 10 分鐘（配速更快）也不列入
    await insertRecord(user.id, { localDate: '2026-11-17', distanceM: 4000, elapsedSec: 600 });

    const records = await rpc<PersonalRecords>(user, 'get_personal_records');

    expect(records.fastest5kRun).toEqual({ activityId: tenK, value: 1800 });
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

/** 往前或往後推幾個月；沒有同一天時落在該月最後一天 */
function addMonths(localDate: string, months: number): string {
  const [year, month, day] = localDate.split('-').map(Number) as [number, number, number];
  const first = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  first.setUTCDate(Math.min(day, lastDay));
  return first.toISOString().slice(0, 10);
}

describe('same-day comparison', () => {
  async function ranges(period: string, anchorDate: string, today: string) {
    const { data, error } = await admin.rpc('get_trend_ranges', {
      p_period: period,
      p_anchor_date: anchorDate,
      p_today: today,
    });
    if (error) throw error;
    return data as Record<string, string>;
  }

  it.each([
    [
      'AC-TRD-01',
      'week',
      '2026-12-09',
      '2026-12-09',
      '2026-12-07',
      '2026-12-09',
      '2026-11-30',
      '2026-12-02',
    ],
    [
      'AC-TRD-02',
      'month',
      '2026-12-13',
      '2026-12-13',
      '2026-12-01',
      '2026-12-13',
      '2026-11-01',
      '2026-11-13',
    ],
    [
      'AC-TRD-11',
      'year',
      '2026-12-13',
      '2026-12-13',
      '2026-01-01',
      '2026-12-13',
      '2025-01-01',
      '2025-12-13',
    ],
    [
      'AC-TRD-02 3/31 vs 2/28',
      'month',
      '2027-03-31',
      '2027-03-31',
      '2027-03-01',
      '2027-03-31',
      '2027-02-01',
      '2027-02-28',
    ],
    [
      'AC-TRD-11 2/29 vs 2/28',
      'year',
      '2028-02-29',
      '2028-02-29',
      '2028-01-01',
      '2028-02-29',
      '2027-01-01',
      '2027-02-28',
    ],
    [
      'AC-TRD-02 ended month',
      'month',
      '2026-11-18',
      '2026-12-13',
      '2026-11-01',
      '2026-11-30',
      '2026-10-01',
      '2026-10-31',
    ],
    [
      'AC-TRD-11 ended year',
      'year',
      '2025-06-15',
      '2026-12-13',
      '2025-01-01',
      '2025-12-31',
      '2024-01-01',
      '2024-12-31',
    ],
  ])(
    '%s period ranges: %s anchor %s today %s',
    async (_, period, anchorDate, today, currentFrom, currentTo, previousFrom, previousTo) => {
      expect(await ranges(period, anchorDate, today)).toEqual({
        currentFrom,
        currentTo,
        previousFrom,
        previousTo,
      });
    },
  );

  it('rejects an unsupported period', async () => {
    const { error } = await admin.rpc('get_trend_ranges', {
      p_period: 'day',
      p_anchor_date: '2026-12-13',
      p_today: '2026-12-13',
    });
    expect(error?.code).toBe('22023');
  });

  // 依台北的今天端到端測試：本期兩筆（期初與今天）、上期兩筆（期初與同一天），
  // 上期同一天的隔天一筆不列入比較（同一天已是上期最後一天時沒有這筆）
  it.each([
    ['AC-TRD-01 this week up to today compares with last week up to the same day', 'week'],
    ['AC-TRD-02 this month up to today compares with last month up to the same day', 'month'],
    ['AC-TRD-11 this year up to today compares with last year up to the same day', 'year'],
  ] as const)('%s', async (_, period) => {
    const today = taipeiToday();
    const from =
      period === 'week'
        ? mondayOf(today)
        : period === 'month'
          ? `${today.slice(0, 7)}-01`
          : `${today.slice(0, 4)}-01-01`;
    const previousFrom =
      period === 'week' ? addDays(from, -7) : addMonths(from, period === 'month' ? -1 : -12);
    const previousTo =
      period === 'week' ? addDays(today, -7) : addMonths(today, period === 'month' ? -1 : -12);
    const previousEnd = addDays(from, -1);

    const user = await newUser();
    await insertRecord(user.id, { localDate: from, distanceM: 5000 });
    await insertRecord(user.id, { localDate: today, startOffsetMin: 120, distanceM: 5000 });
    await insertRecord(user.id, { localDate: previousFrom, distanceM: 5000 });
    await insertRecord(user.id, { localDate: previousTo, startOffsetMin: 120, distanceM: 5000 });
    if (previousTo < previousEnd) {
      await insertRecord(user.id, { localDate: addDays(previousTo, 1), distanceM: 5000 });
    }

    const summary = await rpc<{ current: PeriodTotals; previous: PeriodTotals }>(
      user,
      'get_trend_summary',
      { p_period: period, p_anchor_date: today },
    );

    expect(summary.current).toMatchObject({ from, to: today, activityCount: 2, kcal: 588 });
    expect(summary.previous).toMatchObject({
      from: previousFrom,
      to: previousTo,
      activityCount: 2,
      kcal: 588,
    });
  });
});

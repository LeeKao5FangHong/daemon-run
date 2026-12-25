// #142 荷包蛋的運動獎勵：新增紀錄的端點、grant_activity_coins 與某一天的發放紀錄 GET /wallet/grants
// （07-character/coins.md FR-COIN-01..05、22、23，NFR-COIN-01、02）。每個情境用自己的帳號，餘額從 0 開始。
// 目標獎勵用當天生效中的每日目標（internal.coin_daily_goal 讀 daily_goal_changes，FR-COIN-23）。
// #236 每週目標獎勵（FR-COIN-28、29）：判斷紀錄所在的那一週。test:db 用真正的時鐘，所以那一週的日期
// 以台北的今天推算（236-weekly-goal-reward design.md「測試以台北的今天推算那一週」）。
import { afterAll, describe, expect, it } from 'vitest';

import { callApi } from './helpers/api.ts';
import {
  callEndpoint,
  createManualActivity,
  setActivityState,
  updateActivity,
} from './helpers/endpoint.ts';
import { addDays, insertProfile, insertRecord, mondayOf, taipeiToday } from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
const users: TestUser[] = [];

interface Created {
  activityId: string;
  version: number;
  coins: { items: { type: string; amount: number }[]; isTooOld: boolean };
}

afterAll(async () => {
  await Promise.all(users.map((user) => user.cleanup()));
});

/**
 * AC-COIN-01..49 的情境用的帳號；dailyGoal 是每日目標分鐘數，null 為未設定。
 * 這些 AC 的前提包含「紀錄所在的那一週已經獲得每週目標獎勵」（coins.md），所以先為本週與上週
 * 各插入一筆每週目標獎勵的發放紀錄（最近 7 天的紀錄都在這兩週）。只插入發放紀錄、不動餘額，
 * 預期的荷包蛋數量不變。
 */
async function newUser(dailyGoal: number | null) {
  const user = await newAccount(dailyGoal);
  const monday = mondayOf(taipeiToday());
  const { error } = await admin.from('coin_grants').insert(
    [monday, addDays(monday, -7)].map((localDate) => ({
      user_id: user.id,
      local_date: localDate,
      type: 'weekly_goal',
      amount: 10,
    })),
  );
  if (error) throw error;
  return user;
}

/**
 * 還沒獲得任何每週目標獎勵的新帳號；dailyGoal 是每日目標分鐘數，null 為未設定，
 * weeklyGoal 是很久以前就生效的每週目標天數
 */
async function newAccount(dailyGoal: number | null, weeklyGoal = 1) {
  const user = await createTestUser();
  users.push(user);
  await insertProfile(user.id, weeklyGoal);
  await setDailyGoal(user, dailyGoal);
  if (dailyGoal !== null) {
    // 第一次設定從今天生效；紀錄多半補在前幾天，所以把生效日往前移，當作已經生效一段時間
    const { error } = await admin
      .from('daily_goal_changes')
      .update({ effective_from: addDays(taipeiToday(), -30) })
      .eq('user_id', user.id);
    if (error) throw error;
  }
  return user;
}

async function setDailyGoal(user: TestUser, minutes: number | null) {
  const { error } = await admin
    .from('profiles')
    .update({ daily_goal_minutes: minutes })
    .eq('id', user.id);
  if (error) throw error;
}

/**
 * 新增一筆手動紀錄：daysAgo 天前（台北時間）hour 點開始、minutes 分鐘。
 * 同一天的多筆用不同的 hour，避免重疊。
 */
async function addRecord(
  user: TestUser,
  {
    minutes,
    daysAgo = 1,
    hour = 8,
    type = 'walk',
  }: { minutes: number; daysAgo?: number; hour?: number; type?: string },
) {
  const day = addDays(taipeiToday(), -daysAgo);
  const response = await callEndpoint<Created>(createManualActivity, user, {
    type,
    startedAt: Date.parse(`${day}T${String(hour).padStart(2, '0')}:00:00+08:00`),
    elapsedSec: minutes * 60,
    confirmDuplicate: true,
  });
  expect(response.status).toBe(200);
  return response.body;
}

const coinsOf = async (user: TestUser) =>
  (await callApi<{ coinBalance: number }>('GET /wallet', { user })).body.coinBalance;

/** 某一天（每週目標獎勵是那一週的週一）的發放紀錄，經過 GET /wallet/grants */
const grantsOn = async (user: TestUser, date: string) =>
  (
    await callApi<{ items: { type: string; amount: number }[] }>(
      `GET /wallet/grants?date=${date}`,
      { user },
    )
  ).body.items;

/** 本人所有每週目標獎勵的發放紀錄 */
async function weeklyGrantsOf(user: TestUser) {
  const { data, error } = await admin
    .from('coin_grants')
    .select('id, local_date, amount, activity_id')
    .eq('user_id', user.id)
    .eq('type', 'weekly_goal');
  if (error) throw error;
  return data;
}

/** localDate 是台北的今天的幾天前（addRecord 的 daysAgo） */
const daysAgoOf = (localDate: string) =>
  (Date.parse(taipeiToday()) - Date.parse(localDate)) / 86_400_000;

/** from 到 to（含）的每一天 */
function datesFrom(from: string, to: string): string[] {
  const dates: string[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date);
  return dates;
}

/**
 * 同一週裡最近的 n 天（由早到晚），都在最近 7 天內、不晚於今天。本週到今天為止的天數夠時用本週；
 * 不夠時（台北時間週一、週二）改用上週，這時上週至少還有 5 天在最近 7 天內
 */
function daysOfOneWeek(n: number): string[] {
  const today = taipeiToday();
  const monday = mondayOf(today);
  const thisWeek = datesFrom(monday, today);
  const days = thisWeek.length >= n ? thisWeek : datesFrom(addDays(today, -6), addDays(monday, -1));
  return days.slice(-n);
}

async function updateActivityRow(activityId: string, changes: Record<string, unknown>) {
  const { error } = await admin.from('activities').update(changes).eq('id', activityId);
  if (error) throw error;
}

/**
 * 之前就有的一筆 30 分鐘紀錄：直接寫入、不經過新增紀錄的端點，所以不發荷包蛋，等於「還沒獲得」。
 * 新增時間是現在；isCreatedThatDay 時改成那一天新增（日期已超過最近 7 天，情境又要它當天就新增時）
 */
async function priorRecord(
  user: TestUser,
  localDate: string,
  { startOffsetMin = 0, isCreatedThatDay = false } = {},
) {
  const activityId = await insertRecord(user.id, { localDate, startOffsetMin });
  if (isCreatedThatDay) {
    await updateActivityRow(activityId, { created_at: `${localDate}T12:00:00+08:00` });
  }
  return activityId;
}

describe('運動獎勵與目標獎勵', () => {
  it('AC-COIN-01 今天第一筆 10 分鐘的紀錄得到運動獎勵 10 個', async () => {
    const user = await newUser(null);

    const created = await addRecord(user, { minutes: 10 });

    expect(created.coins).toEqual({ items: [{ type: 'activity', amount: 10 }], isTooOld: false });
    expect(await coinsOf(user)).toBe(10);
  });

  it('AC-COIN-02 同一天再新增一筆不再給運動獎勵', async () => {
    const user = await newUser(null);
    await addRecord(user, { minutes: 10 });

    const second = await addRecord(user, { minutes: 30, hour: 12 });

    expect(second.coins.items).toEqual([]);
    expect(await coinsOf(user)).toBe(10);
  });

  it('AC-COIN-03 目標 5 分鐘、運動 15 分鐘：運動獎勵 10 加目標獎勵 5', async () => {
    const user = await newUser(5);

    const created = await addRecord(user, { minutes: 15 });

    expect(created.coins.items).toEqual([
      { type: 'activity', amount: 10 },
      { type: 'daily_goal', amount: 5 },
    ]);
    expect(await coinsOf(user)).toBe(15);
  });

  it('AC-COIN-04 目標 10 分鐘，分兩筆各 10 分鐘：第一筆 +10，第二筆再 +5', async () => {
    const user = await newUser(10);

    const first = await addRecord(user, { minutes: 10 });
    const second = await addRecord(user, { minutes: 10, hour: 12 });

    expect(first.coins.items).toEqual([{ type: 'activity', amount: 10 }]);
    expect(second.coins.items).toEqual([{ type: 'daily_goal', amount: 5 }]);
    expect(await coinsOf(user)).toBe(15);
  });

  it('AC-COIN-05 目標 10 分鐘、運動 15 分鐘：只得到運動獎勵', async () => {
    const user = await newUser(10);

    await addRecord(user, { minutes: 15 });

    expect(await coinsOf(user)).toBe(10);
  });
});

// 首頁的「已領取」看這支：今天的目標獎勵發了沒（門檻比首頁的「已達成」高，FR-COIN-06）
describe('某一天的發放紀錄（GET /wallet/grants）', () => {
  // newUser 事先插入的每週目標獎勵會隨今天是星期幾落在比較的那一天（週一），所以排除
  const grantsOf = async (user: TestUser, date: string) =>
    (await grantsOn(user, date)).filter((grant) => grant.type !== 'weekly_goal');

  it('FR-COIN-01、02 目標 10 分鐘：運動 15 分鐘只有運動獎勵，再運動 10 分鐘（合計 25）才有目標獎勵', async () => {
    const user = await newUser(10);
    const day = addDays(taipeiToday(), -1);

    await addRecord(user, { minutes: 15 });
    expect(await grantsOf(user, day)).toEqual([{ type: 'activity', amount: 10 }]);

    await addRecord(user, { minutes: 10, hour: 12 });
    expect(await grantsOf(user, day)).toEqual([
      { type: 'activity', amount: 10 },
      { type: 'daily_goal', amount: 5 },
    ]);
  });

  it('只列那一天、只看得到自己的；日期格式不對或沒給日期回 400', async () => {
    const user = await newUser(5);
    const other = await newUser(null);
    const day = addDays(taipeiToday(), -1);
    await addRecord(user, { minutes: 15 });

    expect(await grantsOf(user, addDays(day, -1))).toEqual([]);
    expect(await grantsOf(other, day)).toEqual([]);
    expect((await callApi('GET /wallet/grants?date=12-23', { user })).status).toBe(400);
    expect((await callApi('GET /wallet/grants', { user })).status).toBe(400);
  });
});

describe('補登期限（FR-COIN-04）', () => {
  it('AC-COIN-07 6 天前的紀錄會給，7 天前的不給並標示超過 7 天', async () => {
    const user = await newUser(null);

    const sixDays = await addRecord(user, { minutes: 30, daysAgo: 6 });
    const sevenDays = await addRecord(user, { minutes: 30, daysAgo: 7 });

    expect(sixDays.coins.items).toEqual([{ type: 'activity', amount: 10 }]);
    expect(sevenDays.coins).toEqual({ items: [], isTooOld: true });
    expect(await coinsOf(user)).toBe(10);
  });

  it('FR-COIN-04 明天的紀錄不給荷包蛋，也不會先領走明天的獎勵', async () => {
    // 不事先插入每週目標獎勵：每週目標獎勵也不能先領走
    const user = await newAccount(5);

    const tomorrow = await addRecord(user, { minutes: 30, daysAgo: -1 });

    expect(tomorrow.coins).toEqual({ items: [], isTooOld: false });
    expect(await coinsOf(user)).toBe(0);
    const { count, error } = await admin
      .from('coin_grants')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id);
    if (error) throw error;
    expect(count).toBe(0);
  });
});

describe('之後的變動不補發也不收回（FR-COIN-05）', () => {
  it('AC-COIN-08 目標 30 分鐘、一筆 10 分鐘得 10 個；把時長改成 30 分鐘，荷包蛋不變', async () => {
    const user = await newUser(30);
    const created = await addRecord(user, { minutes: 10 });

    const response = await callEndpoint(updateActivity, user, {
      activityId: created.activityId,
      version: created.version,
      changes: { elapsedSec: 1800 },
    });

    expect(response.status).toBe(200);
    expect(await coinsOf(user)).toBe(10);
  });

  it('AC-COIN-09 刪除紀錄後餘額不變；再新增相同內容也不再給', async () => {
    const user = await newUser(null);
    const created = await addRecord(user, { minutes: 10 });

    const deleted = await callEndpoint(setActivityState, user, {
      activityId: created.activityId,
      version: created.version,
      action: 'delete',
    });
    expect(deleted.status).toBe(200);
    expect(await coinsOf(user)).toBe(10);

    const again = await addRecord(user, { minutes: 10 });
    expect(again.coins.items).toEqual([]);
    expect(await coinsOf(user)).toBe(10);
  });

  it('AC-COIN-10 目標 60 分鐘、已運動 30 分鐘得 10 個；把目標改成 15 分鐘，荷包蛋不變', async () => {
    const user = await newUser(60);
    await addRecord(user, { minutes: 30 });

    await setDailyGoal(user, 15);

    expect(await coinsOf(user)).toBe(10);
  });

  it('AC-COIN-38 從未設定目標、今天已得 10 個；設定 10 分鐘後再新增 10 分鐘，再 +5', async () => {
    const user = await newUser(null);
    await addRecord(user, { minutes: 10, daysAgo: 0 });

    // 第一次設定當天生效（FR-PROF-06）
    await setDailyGoal(user, 10);
    const second = await addRecord(user, { minutes: 10, daysAgo: 0, hour: 12, type: 'run' });

    expect(second.coins.items).toEqual([{ type: 'daily_goal', amount: 5 }]);
    expect(await coinsOf(user)).toBe(15);
  });

  it('AC-COIN-39 目標 10 分鐘（已生效）改為 5 分鐘，今天健走 15 分鐘：今天仍以 10 分鐘判斷，只 +10', async () => {
    const user = await newUser(10);

    await setDailyGoal(user, 5);
    const created = await addRecord(user, { minutes: 15, daysAgo: 0 });

    expect(created.coins.items).toEqual([{ type: 'activity', amount: 10 }]);
    expect(await coinsOf(user)).toBe(10);
    // 修改從明天起生效
    const { data, error } = await admin
      .from('daily_goal_changes')
      .select('daily_goal_minutes, effective_from')
      .eq('user_id', user.id)
      .order('effective_from');
    if (error) throw error;
    expect(data.at(-1)).toEqual({
      daily_goal_minutes: 5,
      effective_from: addDays(taipeiToday(), 1),
    });
  });

  it('隱藏的紀錄不算進當天合計：目標 10 分鐘，隱藏第一筆後再新增 10 分鐘，沒有目標獎勵', async () => {
    const user = await newUser(10);
    const hidden = await addRecord(user, { minutes: 10 });
    const response = await callEndpoint(setActivityState, user, {
      activityId: hidden.activityId,
      version: hidden.version,
      action: 'hide',
    });
    expect(response.status).toBe(200);

    // 沒隱藏的話合計 20 分鐘會得到目標獎勵；隱藏後只算 10 分鐘
    const created = await addRecord(user, { minutes: 10, hour: 12 });

    expect(created.coins.items).toEqual([]);
    expect(await coinsOf(user)).toBe(10);
  });
});

describe('不重複發放（NFR-COIN-01）', () => {
  it('同一天的兩筆紀錄同時新增，每種獎勵只發一次，流水與發放紀錄各一筆', async () => {
    const user = await newUser(5);

    await Promise.all([
      addRecord(user, { minutes: 15 }),
      addRecord(user, { minutes: 15, hour: 12 }),
    ]);

    expect(await coinsOf(user)).toBe(15);
    // 排除 newUser 事先插入的每週目標獎勵
    const { data: grants, error } = await admin
      .from('coin_grants')
      .select('type, amount')
      .eq('user_id', user.id)
      .neq('type', 'weekly_goal');
    expect(error).toBeNull();
    expect(grants?.map((grant) => grant.type).toSorted()).toEqual(['activity', 'daily_goal']);
    const { data: ledger } = await admin
      .from('wallet_ledger')
      .select('delta, reason')
      .eq('user_id', user.id);
    expect(ledger).toHaveLength(2);
    expect(ledger?.every((row) => row.reason === 'earn')).toBe(true);
  });
});

// AC 裡「今天是週四」這類日期改用 daysOfOneWeek 推算；之前的紀錄用 priorRecord 直接寫入，
// 觸發判斷的紀錄一律走新增紀錄的端點
describe('每週目標獎勵（FR-COIN-28、29）', () => {
  it('AC-COIN-50 每週目標 3 天，本週第 3 天有運動：運動獎勵 10 加每週目標獎勵 10', async () => {
    const user = await newAccount(null, 3);
    const [first, second, third] = daysOfOneWeek(3);
    await priorRecord(user, first);
    await priorRecord(user, second);

    const created = await addRecord(user, { minutes: 30, daysAgo: daysAgoOf(third) });

    expect(created.coins).toEqual({
      items: [
        { type: 'activity', amount: 10 },
        { type: 'weekly_goal', amount: 10 },
      ],
      isTooOld: false,
    });
    expect(await coinsOf(user)).toBe(20);
    // 每週目標獎勵列在那一週的週一
    expect(await grantsOn(user, mondayOf(third))).toEqual([{ type: 'weekly_goal', amount: 10 }]);
  });

  it('AC-COIN-51 每週目標 2 天，今天再新增一筆：同一天只算一天，荷包蛋不變', async () => {
    const user = await newAccount(null, 2);
    const first = await addRecord(user, { minutes: 30, daysAgo: 0 });
    expect(first.coins.items).toEqual([{ type: 'activity', amount: 10 }]);

    const second = await addRecord(user, { minutes: 30, daysAgo: 0, hour: 12, type: 'run' });

    expect(second.coins.items).toEqual([]);
    expect(await coinsOf(user)).toBe(10);
    expect(await weeklyGrantsOf(user)).toEqual([]);
  });

  it('AC-COIN-52 每日目標 5 分鐘、每週目標預設 1 天，今天健走 15 分鐘：運動獎勵 10、目標獎勵 5、每週目標獎勵 10，共 25 個', async () => {
    const user = await newAccount(5);

    const created = await addRecord(user, { minutes: 15, daysAgo: 0 });

    expect(created.coins.items).toEqual([
      { type: 'activity', amount: 10 },
      { type: 'daily_goal', amount: 5 },
      { type: 'weekly_goal', amount: 10 },
    ]);
    expect(await coinsOf(user)).toBe(25);
    // 發放紀錄存本週一、記下觸發的紀錄；流水在同一個交易寫入，是三筆裡的最後一筆
    const grants = await weeklyGrantsOf(user);
    expect(grants).toEqual([
      {
        id: expect.any(String),
        local_date: mondayOf(taipeiToday()),
        amount: 10,
        activity_id: created.activityId,
      },
    ]);
    const { data: ledger, error } = await admin
      .from('wallet_ledger')
      .select('currency, delta, reason, balance_after')
      .eq('user_id', user.id)
      .eq('ref_id', grants[0].id);
    if (error) throw error;
    expect(ledger).toEqual([{ currency: 'coin', delta: 10, reason: 'earn', balance_after: 25 }]);
  });

  it('FR-COIN-29 隱藏、刪除與記錄中的紀錄不算有運動的天數', async () => {
    const user = await newAccount(null, 2);
    const [earlier, later] = daysOfOneWeek(2);
    const hidden = await priorRecord(user, earlier);
    const deleted = await priorRecord(user, earlier, { startOffsetMin: 60 });
    const recording = await priorRecord(user, earlier, { startOffsetMin: 120 });
    await updateActivityRow(hidden, { hidden: true });
    await updateActivityRow(deleted, { deleted_at: new Date().toISOString() });
    await updateActivityRow(recording, { status: 'recording' });

    // earlier 那天的三筆都不算，本週只有 later 這一天
    const created = await addRecord(user, { minutes: 30, daysAgo: daysAgoOf(later) });

    expect(created.coins.items).toEqual([{ type: 'activity', amount: 10 }]);
    expect(await weeklyGrantsOf(user)).toEqual([]);
  });

  it('AC-COIN-53 每週目標 3 天改為 2 天：本週仍以 3 天判斷，只得到運動獎勵；新的目標從下週一生效', async () => {
    const user = await newAccount(null, 3);
    const [earlier, later] = daysOfOneWeek(2);
    await priorRecord(user, earlier);

    const { error } = await admin
      .from('profiles')
      .update({ weekly_goal_count: 2 })
      .eq('id', user.id);
    if (error) throw error;
    const created = await addRecord(user, { minutes: 30, daysAgo: daysAgoOf(later) });

    expect(created.coins.items).toEqual([{ type: 'activity', amount: 10 }]);
    expect(await coinsOf(user)).toBe(10);
    // 之前改過，這次的修改從下週一生效（FR-PROF-07）
    const { data, error: changesError } = await admin
      .from('weekly_goal_changes')
      .select('weekly_goal_count, effective_week_start')
      .eq('user_id', user.id)
      .order('effective_week_start');
    if (changesError) throw changesError;
    expect(data.at(-1)).toEqual({
      weekly_goal_count: 2,
      effective_week_start: addDays(mondayOf(taipeiToday()), 7),
    });
  });

  it('AC-COIN-54 每週目標 2 天、已獲得每週目標獎勵：刪除紀錄後荷包蛋不變，再新增也不再發', async () => {
    const user = await newAccount(null, 2);
    const [first, second, third] = daysOfOneWeek(3);
    await priorRecord(user, first);
    const rewarded = await addRecord(user, { minutes: 30, daysAgo: daysAgoOf(second) });
    expect(rewarded.coins.items).toEqual([
      { type: 'activity', amount: 10 },
      { type: 'weekly_goal', amount: 10 },
    ]);

    const deleted = await callEndpoint(setActivityState, user, {
      activityId: rewarded.activityId,
      version: rewarded.version,
      action: 'delete',
    });
    expect(deleted.status).toBe(200);
    expect(await coinsOf(user)).toBe(20);

    const created = await addRecord(user, { minutes: 30, daysAgo: daysAgoOf(third) });

    expect(created.coins.items).toEqual([{ type: 'activity', amount: 10 }]);
    expect(await coinsOf(user)).toBe(30);
    expect(await weeklyGrantsOf(user)).toHaveLength(1);
  });

  // 台北時間週日時，整個上週都超過 7 天，「補登 7 天內的上週紀錄」不可能發生，所以這兩個情境跳過。
  // 其他天上週日一定在最近 7 天內；上週一一定超過 7 天
  const isTaipeiSunday = new Date(`${taipeiToday()}T00:00:00Z`).getUTCDay() === 0;

  it.skipIf(isTaipeiSunday)(
    'AC-COIN-55 每週目標 2 天，補登 7 天內的上週紀錄讓上週達成：發上週的每週目標獎勵',
    async () => {
      const user = await newAccount(null, 2);
      const lastMonday = addDays(mondayOf(taipeiToday()), -7);
      // 上週二有一筆當天新增的紀錄
      await priorRecord(user, addDays(lastMonday, 1), { isCreatedThatDay: true });

      const created = await addRecord(user, {
        minutes: 30,
        daysAgo: daysAgoOf(addDays(lastMonday, 6)),
      });

      expect(created.coins.items).toEqual([
        { type: 'activity', amount: 10 },
        { type: 'weekly_goal', amount: 10 },
      ]);
      expect(await coinsOf(user)).toBe(20);
      expect(await weeklyGrantsOf(user)).toEqual([
        expect.objectContaining({ local_date: lastMonday, amount: 10 }),
      ]);
    },
  );

  it.skipIf(isTaipeiSunday)(
    'AC-COIN-56 每週目標 3 天，超過 7 天才補登的紀錄不算有運動的天數',
    async () => {
      const user = await newAccount(null, 3);
      const lastMonday = addDays(mondayOf(taipeiToday()), -7);
      // 上週五有一筆當天新增的紀錄；今天才補登上週一的紀錄，超過 7 天，沒有荷包蛋
      await priorRecord(user, addDays(lastMonday, 4), { isCreatedThatDay: true });
      const tooOld = await addRecord(user, { minutes: 30, daysAgo: daysAgoOf(lastMonday) });
      expect(tooOld.coins).toEqual({ items: [], isTooOld: true });

      const created = await addRecord(user, {
        minutes: 30,
        daysAgo: daysAgoOf(addDays(lastMonday, 6)),
      });

      // 上週一那筆不算，上週只有 2 天
      expect(created.coins.items).toEqual([{ type: 'activity', amount: 10 }]);
      expect(await coinsOf(user)).toBe(10);
      expect(await weeklyGrantsOf(user)).toEqual([]);
    },
  );

  it('AC-COIN-57 每週目標 2 天，同時新增兩天的紀錄：每週目標獎勵只發一次', async () => {
    const user = await newAccount(null, 2);
    const [first, second, third] = daysOfOneWeek(3);
    await priorRecord(user, first);

    await Promise.all([
      addRecord(user, { minutes: 30, daysAgo: daysAgoOf(second) }),
      addRecord(user, { minutes: 30, daysAgo: daysAgoOf(third) }),
    ]);

    expect(await coinsOf(user)).toBe(30);
    expect(await weeklyGrantsOf(user)).toEqual([
      expect.objectContaining({ local_date: mondayOf(third), amount: 10 }),
    ]);
    // 兩天的運動獎勵與每週目標獎勵，各一筆流水
    const { data: ledger, error } = await admin
      .from('wallet_ledger')
      .select('delta, reason')
      .eq('user_id', user.id);
    if (error) throw error;
    expect(ledger).toEqual([
      { delta: 10, reason: 'earn' },
      { delta: 10, reason: 'earn' },
      { delta: 10, reason: 'earn' },
    ]);
  });
});

describe('目標款進度（FR-COIN-16）', () => {
  const skyProgress = async (user: TestUser) => {
    const response = await callApi<{ items: { id: string; progress: number | null }[] }>(
      'GET /character/colors',
      { user },
    );
    return response.body.items.find((item) => item.id === 'sky')?.progress;
  };

  it('AC-COIN-28 天空藍（累積運動 10 次）的進度隨紀錄增加，隱藏一筆後減少', async () => {
    const user = await newUser(null);
    expect(await skyProgress(user)).toBe(0);
    const first = await addRecord(user, { minutes: 10 });
    await addRecord(user, { minutes: 10, daysAgo: 2 });
    expect(await skyProgress(user)).toBe(2);

    await callEndpoint(setActivityState, user, {
      activityId: first.activityId,
      version: first.version,
      action: 'hide',
    });

    expect(await skyProgress(user)).toBe(1);
  });

  it('AC-COIN-27 補登超過 7 天的紀錄不計入進度', async () => {
    const user = await newUser(null);

    await addRecord(user, { minutes: 10, daysAgo: 8 });

    expect(await skyProgress(user)).toBe(0);
  });

  it('FR-COIN-16 未來日期的紀錄不計入進度', async () => {
    const user = await newUser(null);

    await addRecord(user, { minutes: 10, daysAgo: -1 });
    await addRecord(user, { minutes: 10, daysAgo: -3 });

    expect(await skyProgress(user)).toBe(0);
  });
});

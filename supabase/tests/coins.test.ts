// #142 荷包蛋的運動獎勵：新增紀錄的端點與 grant_activity_coins（07-character/coins.md FR-COIN-01..05、
// 22、23，NFR-COIN-01、02）。每個情境用自己的帳號，餘額從 0 開始。
// #188 合併前目標獎勵用個人資料目前的每日目標（internal.coin_daily_goal），AC-COIN-39 等 #188 再補。
import { afterAll, describe, expect, it } from 'vitest';

import { callApi } from './helpers/api.ts';
import {
  callEndpoint,
  createManualActivity,
  setActivityState,
  updateActivity,
} from './helpers/endpoint.ts';
import { addDays, insertProfile, taipeiToday } from './helpers/fixtures.ts';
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

/** 新帳號；dailyGoal 是每日目標分鐘數，null 為未設定 */
async function newUser(dailyGoal: number | null) {
  const user = await createTestUser();
  users.push(user);
  await insertProfile(user.id);
  await setDailyGoal(user, dailyGoal);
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
    const user = await newUser(5);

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
    await addRecord(user, { minutes: 10 });

    await setDailyGoal(user, 10);
    const second = await addRecord(user, { minutes: 10, hour: 12, type: 'run' });

    expect(second.coins.items).toEqual([{ type: 'daily_goal', amount: 5 }]);
    expect(await coinsOf(user)).toBe(15);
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
    const { data: grants, error } = await admin
      .from('coin_grants')
      .select('type, amount')
      .eq('user_id', user.id);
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

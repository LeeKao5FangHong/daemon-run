// #266 鹹酥雞兌換荷包蛋：POST /shop/exchanges 與資料庫函式 exchange_gems
// （07-character/coins.md：FR-COIN-09、27，NFR-COIN-03、04）。
import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { callApi } from './helpers/api.ts';
import { insertProfile } from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
let user: TestUser;

/** 直接設定兩種幣的餘額，並清掉流水：錢包只能經由資料庫函式寫入，測試用 service role 準備初始值 */
async function setWallet(userId: string, coins: number, gems: number) {
  const reset = await admin.from('wallet_ledger').delete().eq('user_id', userId);
  if (reset.error) throw reset.error;
  const { error } = await admin
    .from('wallets')
    .upsert({ user_id: userId, coin_balance: coins, gem_balance: gems });
  if (error) throw error;
}

async function ledgerOf(userId: string) {
  const { data, error } = await admin
    .from('wallet_ledger')
    .select('currency, delta, reason, ref_id, balance_after')
    .eq('user_id', userId)
    .order('currency');
  if (error) throw error;
  return data;
}

const getWallet = async (who: TestUser) =>
  (await callApi<{ coinBalance: number; gemBalance: number }>('GET /wallet', { user: who })).body;

const exchange = (who: TestUser, gems: unknown, requestId = randomUUID()) =>
  callApi('POST /shop/exchanges', { user: who, body: { gems, requestId } });

beforeAll(async () => {
  user = await createTestUser();
  await insertProfile(user.id);
});

afterAll(async () => {
  await user?.cleanup();
});

describe('兌換', () => {
  beforeEach(async () => {
    await setWallet(user.id, 0, 0);
  });

  it('AC-COIN-14 鹹酥雞 50、荷包蛋 20 兌換 40 個：鹹酥雞 10、荷包蛋 60；兩種幣的流水各新增一筆', async () => {
    await setWallet(user.id, 20, 50);
    const requestId = randomUUID();

    const response = await exchange(user, 40, requestId);

    expect(response).toMatchObject({
      status: 200,
      body: { wallet: { coinBalance: 60, gemBalance: 10 } },
    });
    expect(await getWallet(user)).toEqual({ coinBalance: 60, gemBalance: 10 });
    expect(await ledgerOf(user.id)).toEqual([
      { currency: 'coin', delta: 40, reason: 'exchange', ref_id: requestId, balance_after: 60 },
      { currency: 'gem', delta: -40, reason: 'exchange', ref_id: requestId, balance_after: 10 },
    ]);
  });

  it('AC-COIN-15 鹹酥雞 30 兌換 40 個：不能兌換，說明鹹酥雞不足；餘額不變', async () => {
    await setWallet(user.id, 0, 30);

    const response = await exchange(user, 40);

    expect(response).toMatchObject({
      status: 409,
      body: { error: { code: 'insufficient_gems' } },
    });
    expect(await getWallet(user)).toEqual({ coinBalance: 0, gemBalance: 30 });
    expect(await ledgerOf(user.id)).toEqual([]);
  });

  it('AC-COIN-20 鹹酥雞 50、荷包蛋 0 兌換 30 個時連按兩次確認：只兌換一次，鹹酥雞 20、荷包蛋 30', async () => {
    await setWallet(user.id, 0, 50);
    const requestId = randomUUID();

    const results = await Promise.all([
      exchange(user, 30, requestId),
      exchange(user, 30, requestId),
    ]);
    const again = await exchange(user, 30, requestId);

    expect(results.map((result) => result.status)).toEqual([200, 200]);
    expect(again).toMatchObject({
      status: 200,
      body: { wallet: { coinBalance: 30, gemBalance: 20 } },
    });
    expect(await getWallet(user)).toEqual({ coinBalance: 30, gemBalance: 20 });
    expect(await ledgerOf(user.id)).toHaveLength(2);
  });

  it('AC-COIN-26 鹹酥雞 50、荷包蛋 0 兌換 1 個：鹹酥雞 49、荷包蛋 1', async () => {
    await setWallet(user.id, 0, 50);

    const response = await exchange(user, 1);

    expect(response).toMatchObject({
      status: 200,
      body: { wallet: { coinBalance: 1, gemBalance: 49 } },
    });
  });

  it('AC-COIN-26 兌換上限為鹹酥雞餘額：50 個全部可換，51 個不能換', async () => {
    await setWallet(user.id, 0, 50);

    expect((await exchange(user, 51)).body).toMatchObject({
      error: { code: 'insufficient_gems' },
    });
    expect((await exchange(user, 50)).body).toEqual({
      wallet: { coinBalance: 50, gemBalance: 0 },
    });
  });

  it('NFR-COIN-03 同一個請求識別碼換了數量：回 conflict，餘額不變', async () => {
    await setWallet(user.id, 0, 50);
    const requestId = randomUUID();
    expect((await exchange(user, 10, requestId)).status).toBe(200);

    const response = await exchange(user, 20, requestId);

    expect(response).toMatchObject({ status: 409, body: { error: { code: 'conflict' } } });
    expect(await getWallet(user)).toEqual({ coinBalance: 10, gemBalance: 40 });
  });

  it('NFR-COIN-03 購買用過的請求識別碼拿來兌換：回 conflict，不兌換', async () => {
    await setWallet(user.id, 500, 50);
    const requestId = randomUUID();
    const bought = await callApi('POST /shop/purchases', {
      user,
      body: { itemKind: 'accessory', itemId: 'cap', requestId },
    });
    expect(bought.status).toBe(200);

    const response = await exchange(user, 10, requestId);

    expect(response).toMatchObject({ status: 409, body: { error: { code: 'conflict' } } });
    expect(await getWallet(user)).toMatchObject({ gemBalance: 50 });
  });

  it('FR-COIN-09 數量要是 1 以上的整數：0、負數、小數都回 invalid_request', async () => {
    await setWallet(user.id, 0, 50);

    for (const gems of [0, -1, 1.5, '10']) {
      expect((await exchange(user, gems)).body).toMatchObject({
        error: { code: 'invalid_request' },
      });
    }
    const direct = await admin.rpc('exchange_gems', {
      p_user_id: user.id,
      p_gems: 0,
      p_request_id: randomUUID(),
    });
    expect(direct.data).toEqual({ error: 'invalid_request' });
    expect(await getWallet(user)).toEqual({ coinBalance: 0, gemBalance: 50 });
  });

  it('FR-COIN-27 兌換來的荷包蛋不算進煎蛋的累計', async () => {
    await setWallet(user.id, 0, 100);
    const progress = async () => {
      const { data, error } = await user.client.rpc('get_character_progress');
      if (error) throw error;
      return (data as { coin_earned_total: number }).coin_earned_total;
    };
    const before = await progress();

    expect((await exchange(user, 100)).status).toBe(200);

    expect(await progress()).toBe(before);
  });
});

describe('權限（NFR-COM-02）', () => {
  it('前端不能直接呼叫兌換的資料庫函式', async () => {
    await setWallet(user.id, 0, 50);

    const { error } = await user.client.rpc('exchange_gems', {
      p_user_id: user.id,
      p_gems: 10,
      p_request_id: randomUUID(),
    });

    expect(error).not.toBeNull();
    expect(await getWallet(user)).toEqual({ coinBalance: 0, gemBalance: 50 });
  });

  it('沒有登入不能兌換', async () => {
    const response = await callApi('POST /shop/exchanges', {
      body: { gems: 1, requestId: randomUUID() },
      // 帶上前端的標頭，才會走到登入檢查，而不是先被 CSRF 擋下
      headers: { 'X-Requested-With': 'daemon-run' },
    });

    expect(response).toMatchObject({ status: 401, body: { error: { code: 'unauthorized' } } });
  });
});

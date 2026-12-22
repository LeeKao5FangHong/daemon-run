// #142 角色系統：造型、目錄、錢包與購買的端點與資料庫函式（07-character：FR-CHAR-05、09、14，
// FR-SHOP-04..06、09、10，NFR-SHOP-02、NFR-COM-02）。
import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { callApi } from './helpers/api.ts';
import { insertProfile } from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
let user: TestUser;
let other: TestUser;

/** 直接設定餘額：錢包只能經由資料庫函式寫入，測試用 service role 準備初始值 */
async function setCoins(userId: string, coins: number) {
  const { error } = await admin
    .from('wallets')
    .upsert({ user_id: userId, coin_balance: coins, gem_balance: 0 });
  if (error) throw error;
}

async function ledgerOf(userId: string) {
  const { data, error } = await admin
    .from('wallet_ledger')
    .select('delta, reason, ref_id, balance_after')
    .eq('user_id', userId)
    .order('created_at');
  if (error) throw error;
  return data;
}

const purchase = (
  who: TestUser,
  itemId: string,
  requestId = randomUUID(),
  itemKind = 'accessory',
) => callApi('POST /shop/purchases', { user: who, body: { itemKind, itemId, requestId } });

beforeAll(async () => {
  user = await createTestUser();
  other = await createTestUser();
  await insertProfile(user.id);
  await insertProfile(other.id);
});

afterAll(async () => {
  await user?.cleanup();
  await other?.cleanup();
});

describe('目錄與預設', () => {
  it('AC-CHAR-02 新使用者是預設色、不佩戴任何配件，荷包蛋 0', async () => {
    const look = await callApi('GET /character/look', { user });
    const wallet = await callApi('GET /wallet', { user });

    expect(look).toMatchObject({
      status: 200,
      body: { colorId: 'default', faceId: null, hatId: null, accessoryId: null, updatedAt: null },
    });
    expect(wallet.body).toEqual({ coinBalance: 0, gemBalance: 0 });
  });

  it('目錄有 coins.md 的 15 件配件與 6 種顏色，預設色已擁有', async () => {
    const accessories = await callApi<{ items: { id: string }[] }>('GET /character/accessories', {
      user,
    });
    const colors = await callApi<{ items: { id: string; isOwned: boolean }[] }>(
      'GET /character/colors',
      { user },
    );

    expect(accessories.body.items).toHaveLength(15);
    expect(colors.body.items.map((color) => color.id)).toEqual([
      'default',
      'sky',
      'peach',
      'sun',
      'lavender',
      'rainbow',
    ]);
    expect(colors.body.items.find((color) => color.id === 'default')?.isOwned).toBe(true);
  });
});

describe('購買', () => {
  it('AC-SHOP-06 荷包蛋不足時不能購買，回傳差額，餘額不變', async () => {
    await setCoins(user.id, 50);

    const response = await purchase(user, 'round-glasses');

    expect(response).toMatchObject({
      status: 409,
      body: { error: { code: 'insufficient_coins', shortfall: 40 } },
    });
    expect((await callApi('GET /wallet', { user })).body).toMatchObject({ coinBalance: 50 });
  });

  it('AC-SHOP-04 荷包蛋 1,280 買棒球帽（90）：變 1,190，棒球帽已擁有，流水新增一筆 -90', async () => {
    await setCoins(user.id, 1280);

    const response = await purchase(user, 'cap');
    const items = await callApi<{ items: { id: string; isOwned: boolean }[] }>(
      'GET /character/accessories',
      { user },
    );

    expect(response).toMatchObject({
      status: 200,
      body: { wallet: { coinBalance: 1190 }, itemKind: 'accessory', itemId: 'cap' },
    });
    expect(items.body.items.find((item) => item.id === 'cap')?.isOwned).toBe(true);
    expect(await ledgerOf(user.id)).toContainEqual({
      delta: -90,
      reason: 'item_purchase',
      ref_id: 'cap',
      balance_after: 1190,
    });
  });

  it('AC-SHOP-08 同一個請求識別碼送兩次（含同時送出）只扣款一次、只新增一筆流水', async () => {
    await setCoins(user.id, 500);
    const requestId = randomUUID();

    const results = await Promise.all([
      purchase(user, 'headband', requestId),
      purchase(user, 'headband', requestId),
    ]);
    const again = await purchase(user, 'headband', requestId);

    expect(results.map((result) => result.status)).toEqual([200, 200]);
    expect(again.body).toMatchObject({ wallet: { coinBalance: 440 } });
    const rows = (await ledgerOf(user.id)).filter((row) => row.ref_id === 'headband');
    expect(rows).toHaveLength(1);
  });

  it('NFR-SHOP-02 同一個請求識別碼換成別的物品：回 conflict，不扣款也不擁有', async () => {
    await setCoins(user.id, 500);
    const requestId = randomUUID();
    const first = await purchase(user, 'sprout', requestId);
    expect(first.status).toBe(200);
    const before = (await callApi<{ coinBalance: number }>('GET /wallet', { user })).body;

    const response = await purchase(user, 'flower', requestId);

    expect(response).toMatchObject({ status: 409, body: { error: { code: 'conflict' } } });
    expect((await callApi('GET /wallet', { user })).body).toEqual(before);
    const { data, error } = await admin
      .from('user_accessories')
      .select('accessory_id')
      .eq('user_id', user.id)
      .eq('accessory_id', 'flower');
    if (error) throw error;
    expect(data).toHaveLength(0);
  });

  it('AC-SHOP-09 已擁有的再送一次購買：回錯誤、不扣款', async () => {
    const before = (await callApi<{ coinBalance: number }>('GET /wallet', { user })).body;

    const response = await purchase(user, 'cap');

    expect(response).toMatchObject({ status: 409, body: { error: { code: 'already_owned' } } });
    expect((await callApi('GET /wallet', { user })).body).toEqual(before);
  });

  it('FR-COIN-10 目標款與特殊顏色也能購買；預設色與不存在的物品回傳 not_found', async () => {
    await setCoins(user.id, 1000);

    expect((await purchase(user, 'scarf')).status).toBe(200);
    expect((await purchase(user, 'sky', randomUUID(), 'color')).status).toBe(200);
    expect((await purchase(user, 'default', randomUUID(), 'color')).body).toMatchObject({
      error: { code: 'not_found' },
    });
    expect((await purchase(user, 'no-such-item')).body).toMatchObject({
      error: { code: 'not_found' },
    });
    expect((await callApi('GET /wallet', { user })).body).toMatchObject({ coinBalance: 550 });
  });

  it('NFR-SHOP-01 每一筆流水的餘額都不為負，最後一筆等於目前餘額', async () => {
    const rows = await ledgerOf(user.id);
    const wallet = (await callApi<{ coinBalance: number }>('GET /wallet', { user })).body;

    expect(rows.every((row) => row.balance_after >= 0)).toBe(true);
    expect(rows.at(-1)?.balance_after).toBe(wallet.coinBalance);
  });
});

describe('造型', () => {
  it('AC-CHAR-03 帽子類戴棒球帽、配件類戴圍巾、顏色天空藍，儲存後讀回相同（AC-CHAR-09）', async () => {
    const look = { colorId: 'sky', faceId: null, hatId: 'cap', accessoryId: 'scarf' };

    const saved = await callApi('PUT /character/look', { user, body: look });
    const read = await callApi('GET /character/look', { user });

    expect(saved).toMatchObject({ status: 200, body: look });
    expect(read.body).toMatchObject(look);
  });

  it('AC-CHAR-12 含未擁有的配件或放錯類別時回傳 item_not_owned，造型不變', async () => {
    const notOwned = await callApi('PUT /character/look', {
      user,
      body: { colorId: 'sky', faceId: null, hatId: 'crown', accessoryId: null },
    });
    const wrongSlot = await callApi('PUT /character/look', {
      user,
      body: { colorId: 'sky', faceId: 'cap', hatId: null, accessoryId: null },
    });

    expect(notOwned).toMatchObject({ status: 403, body: { error: { code: 'item_not_owned' } } });
    expect(wrongSlot).toMatchObject({ status: 403, body: { error: { code: 'item_not_owned' } } });
    expect((await callApi('GET /character/look', { user })).body).toMatchObject({
      hatId: 'cap',
      accessoryId: 'scarf',
    });
  });
});

describe('權限（NFR-COM-02）', () => {
  it('另一個使用者讀不到這個人的造型、擁有與錢包', async () => {
    for (const table of ['character_looks', 'user_accessories', 'user_colors', 'wallets']) {
      const { data, error } = await other.client
        .from(table)
        .select('user_id')
        .eq('user_id', user.id);
      expect(error).toBeNull();
      expect(data).toEqual([]);
    }
    expect((await callApi('GET /wallet', { user: other })).body).toEqual({
      coinBalance: 0,
      gemBalance: 0,
    });
  });

  it('前端不能直接改錢包，也不能呼叫購買與發放的資料庫函式', async () => {
    const update = await user.client
      .from('wallets')
      .update({ coin_balance: 99999 })
      .eq('user_id', user.id)
      .select();
    const buy = await user.client.rpc('purchase_character_item', {
      p_user_id: user.id,
      p_item_kind: 'accessory',
      p_item_id: 'crown',
      p_request_id: randomUUID(),
    });
    const grant = await user.client.rpc('grant_activity_coins', {
      p_user_id: user.id,
      p_activity_id: randomUUID(),
    });

    expect(update.error).not.toBeNull();
    expect(buy.error).not.toBeNull();
    expect(grant.error).not.toBeNull();
  });
});

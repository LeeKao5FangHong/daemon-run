// App 內購買鹹酥雞（#241 PoC，規格待 #238 補）：測試商店的購買憑證入帳、去重與流水。
// 測試商店只在開了測試工具的環境可用，這裡自己建一個 testEndpoints 為 true 的 app。
import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createApp } from '../functions/api/app.ts';
import { createTestDeps } from './helpers/api.ts';
import { insertProfile } from './helpers/fixtures.ts';
import { randomTestIp } from './helpers/ip.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
const appWithTestStore = createApp({ ...createTestDeps(), testEndpoints: true });
const appWithoutTestStore = createApp({ ...createTestDeps(), testEndpoints: false });
let user: TestUser;
let other: TestUser;

async function redeem(
  who: TestUser,
  body: Record<string, unknown>,
  app: ReturnType<typeof createApp> = appWithTestStore,
) {
  const token = (await who.client.auth.getSession()).data.session?.access_token;
  const response = await app.request('/api/v1/shop/app-store-purchases', {
    method: 'POST',
    headers: {
      'X-Forwarded-For': randomTestIp(),
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
}

const testPurchase = (productId = 'gems_30', purchaseToken = `test_${randomUUID()}`) => ({
  store: 'test',
  productId,
  purchaseToken,
});

async function gemLedgerOf(userId: string) {
  const { data, error } = await admin
    .from('wallet_ledger')
    .select('delta, reason, balance_after')
    .eq('user_id', userId)
    .eq('currency', 'gem')
    .order('created_at');
  if (error) throw error;
  return data;
}

beforeAll(async () => {
  user = await createTestUser();
  other = await createTestUser();
  await insertProfile(user.id);
  await insertProfile(other.id);
  const { error } = await admin
    .from('wallets')
    .upsert({ user_id: user.id, coin_balance: 0, gem_balance: 12 });
  if (error) throw error;
});

afterAll(async () => {
  await user?.cleanup();
  await other?.cleanup();
});

describe('App 內購買鹹酥雞（#241 PoC）', () => {
  it('測試商店購買 30 個：鹹酥雞 12 → 42，流水新增 +30', async () => {
    const result = await redeem(user, testPurchase('gems_30'));

    expect(result).toEqual({
      status: 200,
      body: { wallet: { coinBalance: 0, gemBalance: 42 }, gems: 30, isCredited: true },
    });
    expect(await gemLedgerOf(user.id)).toEqual([
      { delta: 30, reason: 'gem_purchase', balance_after: 42 },
    ]);
  });

  it('同一個憑證重送（App 重開後補送）：不重複入帳', async () => {
    const purchase = testPurchase('gems_50');
    const first = await redeem(user, purchase);
    const again = await redeem(user, purchase);

    expect(first.body).toMatchObject({ wallet: { gemBalance: 92 }, isCredited: true });
    expect(again).toEqual({
      status: 200,
      body: { wallet: { coinBalance: 0, gemBalance: 92 }, gems: 50, isCredited: false },
    });
    expect(await gemLedgerOf(user.id)).toHaveLength(2);
  });

  it('憑證被別的帳號拿去用：回 conflict，對方不入帳', async () => {
    const purchase = testPurchase('gems_100');
    await redeem(user, purchase);

    const stolen = await redeem(other, purchase);

    expect(stolen).toEqual({ status: 409, body: { error: { code: 'conflict' } } });
    const { data } = await admin.from('wallets').select('gem_balance').eq('user_id', other.id);
    expect(data?.[0]?.gem_balance ?? 0).toBe(0);
  });

  it('同一個憑證換成別的商品：回 conflict，不入帳', async () => {
    const purchase = testPurchase('gems_30');
    await redeem(other, purchase);

    expect(await redeem(other, { ...purchase, productId: 'gems_300' })).toEqual({
      status: 409,
      body: { error: { code: 'conflict' } },
    });
    expect(await gemLedgerOf(other.id)).toHaveLength(1);
  });

  it('沒有開測試工具的環境：回 store_unavailable，不入帳', async () => {
    const before = await gemLedgerOf(user.id);

    expect(await redeem(user, testPurchase(), appWithoutTestStore)).toEqual({
      status: 422,
      body: { error: { code: 'store_unavailable' } },
    });
    expect(await gemLedgerOf(user.id)).toEqual(before);
  });

  it('使用者只讀得到自己的購買紀錄', async () => {
    const { data, error } = await other.client.from('app_store_purchases').select('user_id');

    expect(error).toBeNull();
    expect(data?.length).toBeGreaterThan(0);
    expect(new Set(data?.map((row) => row.user_id))).toEqual(new Set([other.id]));
  });
});

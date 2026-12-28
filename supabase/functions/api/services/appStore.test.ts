// App 內購買鹹酥雞（#241 PoC）：規格還沒有 AC（#238 待補），測試名稱標 PoC
import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import {
  appStorePurchaseRequestSchema,
  appStorePurchaseResponseSchema,
  type AppStorePurchaseRequest,
} from '../../../../src/types/api/character.ts';
import { EndpointError } from '../../_shared/errors.ts';
import { createApp } from '../app.ts';
import { gemsOfProduct, redeemAppStorePurchase } from './appStore.ts';

function fakeRpc(data: unknown) {
  const rpc = vi.fn(async () => ({ data, error: null }));
  return { admin: { rpc } as unknown as SupabaseClient, rpc };
}

const USER = 'user-1';
const TOKEN = 'test_11111111-1111-4111-8111-111111111111';
const request = (overrides: Partial<AppStorePurchaseRequest> = {}): AppStorePurchaseRequest => ({
  store: 'test',
  productId: 'gems_30',
  purchaseToken: TOKEN,
  ...overrides,
});
const enabled = { isTestStoreEnabled: true };

async function codeOf(promise: Promise<unknown>) {
  const error = await promise.catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(EndpointError);
  return (error as EndpointError).code;
}

describe('App 內購買鹹酥雞（#241 PoC）', () => {
  it('商品代碼對應 30、50、100、150、300 個；不認得的代碼沒有個數', () => {
    expect(['gems_30', 'gems_50', 'gems_100', 'gems_150', 'gems_300'].map(gemsOfProduct)).toEqual([
      30, 50, 100, 150, 300,
    ]);
    expect(gemsOfProduct('gems_999')).toBeUndefined();
    expect(gemsOfProduct('toString')).toBeUndefined();
  });

  it('測試商店：依商品代碼決定個數並入帳，回傳新餘額', async () => {
    const { admin, rpc } = fakeRpc({ coinBalance: 5, gemBalance: 42, gems: 30, isCredited: true });

    const result = await redeemAppStorePurchase(admin, USER, request(), enabled);

    expect(rpc).toHaveBeenCalledWith('credit_app_store_purchase', {
      p_user_id: USER,
      p_store: 'test',
      p_product_id: 'gems_30',
      p_purchase_token: TOKEN,
      p_gems: 30,
    });
    expect(appStorePurchaseResponseSchema.parse(result)).toEqual({
      wallet: { coinBalance: 5, gemBalance: 42 },
      gems: 30,
      isCredited: true,
    });
  });

  it('同一個憑證重送：回傳目前餘額與 isCredited false', async () => {
    const { admin } = fakeRpc({ coinBalance: 5, gemBalance: 42, gems: 30, isCredited: false });

    const result = await redeemAppStorePurchase(admin, USER, request(), enabled);

    expect(result.isCredited).toBe(false);
    expect(result.wallet.gemBalance).toBe(42);
  });

  it('憑證已被別的帳號用過：回 conflict', async () => {
    const { admin } = fakeRpc({ error: 'conflict' });

    expect(await codeOf(redeemAppStorePurchase(admin, USER, request(), enabled))).toBe('conflict');
  });

  it('沒有開測試工具的環境（正式環境）：測試商店回 store_unavailable，不入帳', async () => {
    const { admin, rpc } = fakeRpc({});

    expect(
      await codeOf(redeemAppStorePurchase(admin, USER, request(), { isTestStoreEnabled: false })),
    ).toBe('store_unavailable');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('測試商店的憑證格式不對：回 purchase_invalid，不入帳', async () => {
    const { admin, rpc } = fakeRpc({});

    expect(
      await codeOf(
        redeemAppStorePurchase(admin, USER, request({ purchaseToken: 'free-gems' }), enabled),
      ),
    ).toBe('purchase_invalid');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('Google Play、App Store 還沒串接：回 store_unavailable，不入帳', async () => {
    const { admin, rpc } = fakeRpc({});

    for (const store of ['google_play', 'app_store'] as const) {
      expect(await codeOf(redeemAppStorePurchase(admin, USER, request({ store }), enabled))).toBe(
        'store_unavailable',
      );
    }
    expect(rpc).not.toHaveBeenCalled();
  });

  it('不認得的商品代碼：回 not_found，不入帳', async () => {
    const { admin, rpc } = fakeRpc({});

    expect(
      await codeOf(redeemAppStorePurchase(admin, USER, request({ productId: 'gems_1' }), enabled)),
    ).toBe('not_found');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('請求格式：商品代碼不接受特殊字元，憑證不能空白', () => {
    expect(appStorePurchaseRequestSchema.safeParse(request()).success).toBe(true);
    expect(appStorePurchaseRequestSchema.safeParse(request({ productId: 'gems 30' })).success).toBe(
      false,
    );
    expect(appStorePurchaseRequestSchema.safeParse(request({ purchaseToken: '' })).success).toBe(
      false,
    );
  });

  it('API 要登入，文件裡有這支 API', async () => {
    const app = createApp({
      url: 'http://127.0.0.1:1',
      anonKey: 'anon',
      admin: fakeRpc({}).admin,
      mail: {
        signUp: async () => undefined,
        resendSignup: async () => undefined,
        sendPasswordResetCode: async () => undefined,
      },
      email: { send: async () => undefined },
    });
    const docs = (await (await app.request('/api/v1/openapi.json')).json()) as {
      paths: Record<string, unknown>;
    };
    expect(Object.keys(docs.paths)).toContain('/api/v1/shop/app-store-purchases');

    const response = await app.request('/api/v1/shop/app-store-purchases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'daemon-run' },
      body: JSON.stringify(request()),
    });
    expect(response.status).toBe(401);
  });
});

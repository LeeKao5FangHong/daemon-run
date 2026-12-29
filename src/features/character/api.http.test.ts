import { afterEach, describe, expect, it, vi } from 'vitest';

import { RAINBOW_COLOR } from '@/components/mascotLook';
import { ApiError } from '@/lib/apiError';

import { httpCharacterApi, httpShopApi } from './api.http';

function respond(body: unknown, status = 200) {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

const REQUEST_ID = '11111111-1111-4111-8111-111111111111';

describe('httpCharacterApi', () => {
  it('AC-CHAR-02 沒有儲存過的造型（updatedAt 為 null）當成 0', async () => {
    const fetchMock = respond({
      colorId: 'default',
      faceId: null,
      hatId: null,
      accessoryId: null,
      sockId: null,
      specialId: null,
      updatedAt: null,
    });

    await expect(httpCharacterApi.getLook()).resolves.toMatchObject({
      colorId: 'default',
      updatedAt: 0,
    });
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/character/look');
  });

  it('儲存造型用 PUT 送出五個欄位', async () => {
    const look = {
      colorId: 'sky',
      faceId: null,
      hatId: 'cap',
      accessoryId: 'scarf',
      sockId: 'red-stripe-socks',
      specialId: null,
    };
    const fetchMock = respond({ ...look, updatedAt: 1797825927480 });

    await httpCharacterApi.saveLook(look);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/v1/character/look');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body as string)).toEqual(look);
  });

  it('AC-CHAR-12 造型含未擁有的物品時丟出 item_not_owned', async () => {
    respond({ error: { code: 'item_not_owned' } }, 403);

    await expect(
      httpCharacterApi.saveLook({
        colorId: 'default',
        faceId: null,
        hatId: 'crown',
        accessoryId: null,
        sockId: null,
        specialId: null,
      }),
    ).rejects.toMatchObject({ code: 'item_not_owned' });
  });

  it('彩虹沒有 hex，換成前端畫的漸層', async () => {
    respond({
      items: [
        {
          id: 'rainbow',
          name: '彩虹',
          hex: null,
          acquire: 'goal',
          price: 800,
          unlockRule: { metric: 'goal_streak_days', threshold: 30 },
          progress: 3,
          sortOrder: 6,
          isOwned: false,
        },
      ],
    });

    const [rainbow] = await httpCharacterApi.getColors();

    expect(rainbow).toMatchObject({ hex: RAINBOW_COLOR, progress: 3 });
  });
});

describe('httpShopApi', () => {
  it('AC-SHOP-04 購買送出種類、id 與請求識別碼，回傳新的餘額', async () => {
    const fetchMock = respond({
      wallet: { coinBalance: 1190, gemBalance: 0 },
      itemKind: 'accessory',
      itemId: 'cap',
    });

    const result = await httpShopApi.purchaseItem({
      itemKind: 'accessory',
      itemId: 'cap',
      requestId: REQUEST_ID,
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/v1/shop/purchases');
    expect(JSON.parse(init.body as string)).toEqual({
      itemKind: 'accessory',
      itemId: 'cap',
      requestId: REQUEST_ID,
    });
    expect(result.wallet.coinBalance).toBe(1190);
  });

  it('AC-SHOP-06 荷包蛋不足時丟出 insufficient_coins', async () => {
    respond({ error: { code: 'insufficient_coins', shortfall: 40 } }, 409);

    const error = await httpShopApi
      .purchaseItem({ itemKind: 'accessory', itemId: 'round-glasses', requestId: REQUEST_ID })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: 'insufficient_coins', status: 409 });
  });

  it('某一天的荷包蛋發放紀錄：帶日期查詢，回傳運動獎勵與目標獎勵', async () => {
    const fetchMock = respond({
      items: [
        { type: 'activity', amount: 10 },
        { type: 'daily_goal', amount: 5 },
      ],
    });

    await expect(httpShopApi.getCoinGrants('2026-12-23')).resolves.toEqual([
      { type: 'activity', amount: 10 },
      { type: 'daily_goal', amount: 5 },
    ]);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/wallet/grants?date=2026-12-23');
  });

  it('FR-COIN-28 週一的發放紀錄包含那一週的每週目標獎勵', async () => {
    respond({
      items: [
        { type: 'activity', amount: 10 },
        { type: 'weekly_goal', amount: 10 },
      ],
    });

    await expect(httpShopApi.getCoinGrants('2026-12-21')).resolves.toEqual([
      { type: 'activity', amount: 10 },
      { type: 'weekly_goal', amount: 10 },
    ]);
  });

  it('AC-COIN-14 兌換送出數量與請求識別碼，回傳兌換後的餘額', async () => {
    const fetchMock = respond({ wallet: { coinBalance: 60, gemBalance: 10 } });

    const result = await httpShopApi.exchangeGems({ gems: 40, requestId: REQUEST_ID });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/v1/shop/exchanges');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({ gems: 40, requestId: REQUEST_ID });
    expect(result).toEqual({ wallet: { coinBalance: 60, gemBalance: 10 } });
  });

  it('AC-COIN-15 鹹酥雞不足時丟出 insufficient_gems', async () => {
    respond({ error: { code: 'insufficient_gems' } }, 409);

    const error = await httpShopApi
      .exchangeGems({ gems: 40, requestId: REQUEST_ID })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: 'insufficient_gems', status: 409 });
  });
});

describe('httpShopApi 鹹酥雞訂單（#216）', () => {
  it('FR-SHOP-07 buyGems 以 POST /gem-orders 送出方案，回傳綠界付款表單', async () => {
    const order = {
      orderId: '11111111-1111-4111-8111-111111111111',
      action: 'https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5',
      fields: { MerchantID: '3002607', CheckMacValue: 'ABC' },
    };
    const fetchMock = respond(order, 201);

    await expect(httpShopApi.buyGems({ gems: 30 })).resolves.toEqual(order);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/v1/gem-orders');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({ gems: 30 });
  });

  it('綠界設定缺少時丟出 payment_unavailable', async () => {
    respond({ error: { code: 'payment_unavailable' } }, 503);

    await expect(httpShopApi.buyGems({ gems: 30 })).rejects.toMatchObject({
      code: 'payment_unavailable',
    });
  });

  it('getGemOrder 讀取訂單狀態', async () => {
    const order = {
      id: '11111111-1111-4111-8111-111111111111',
      gems: 30,
      amountTwd: 30,
      status: 'paid',
      createdAt: 1797825927480,
      paidAt: 1797825987480,
    };
    const fetchMock = respond(order);

    await expect(httpShopApi.getGemOrder(order.id)).resolves.toEqual(order);
    expect(fetchMock.mock.calls[0][0]).toBe(`/api/v1/gem-orders/${order.id}`);
  });
});

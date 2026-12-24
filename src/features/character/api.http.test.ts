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
      updatedAt: null,
    });

    await expect(httpCharacterApi.getLook()).resolves.toMatchObject({
      colorId: 'default',
      updatedAt: 0,
    });
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/character/look');
  });

  it('儲存造型用 PUT 送出四個欄位', async () => {
    const look = { colorId: 'sky', faceId: null, hatId: 'cap', accessoryId: 'scarf' };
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

  it('每週達標獎勵沒有後端，不發放', async () => {
    respond({ coinBalance: 20, gemBalance: 0 });

    await expect(httpShopApi.claimWeeklyReward('2026-12-21')).resolves.toEqual({
      wallet: { coinBalance: 20, gemBalance: 0 },
      isGranted: false,
    });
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
});

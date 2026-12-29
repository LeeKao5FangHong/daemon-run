import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  accessoryListResponseSchema,
  characterLookSchema,
  coinGrantListResponseSchema,
  colorListResponseSchema,
  exchangeResponseSchema,
  purchaseResponseSchema,
} from '../../../../src/types/api/character.ts';
import { EndpointError } from '../../_shared/errors.ts';
import {
  DEFAULT_LOOK,
  exchangeGems,
  getLook,
  getWallet,
  listAccessories,
  listCoinGrants,
  listColors,
  purchaseItem,
  saveLook,
} from './character.ts';

// 只做出這些函式用到的查詢鏈；maybeSingle 回傳表格的第一列
function fakeDb(tables: Record<string, unknown[]>, progress: unknown = {}) {
  return {
    rpc: async () => ({ data: progress, error: null }),
    from: (table: string) => {
      const result = { data: tables[table] ?? [], error: null };
      const builder = {
        select: () => builder,
        eq: () => builder,
        order: () => builder,
        returns: async () => result,
        maybeSingle: async () => ({ data: result.data[0] ?? null, error: null }),
      };
      return builder;
    },
  } as unknown as SupabaseClient;
}

function fakeRpc(data: unknown) {
  const rpc = vi.fn(async () => ({ data, error: null }));
  return { admin: { rpc } as unknown as SupabaseClient, rpc };
}

const USER = 'user-1';
const REQUEST = '11111111-1111-4111-8111-111111111111';

describe('getLook', () => {
  it('AC-CHAR-02 沒有儲存過時回傳預設色、三類都不佩戴', async () => {
    const look = await getLook(fakeDb({}));

    expect(characterLookSchema.parse(look)).toEqual(DEFAULT_LOOK);
  });

  it('AC-CHAR-08 回傳已儲存的造型，換裝置登入也相同', async () => {
    const look = await getLook(
      fakeDb({
        character_looks: [
          {
            color_id: 'sky',
            face_id: null,
            hat_id: 'cap',
            accessory_id: 'scarf',
            updated_at: '2026-12-21T02:00:00Z',
          },
        ],
      }),
    );

    expect(look).toEqual({
      colorId: 'sky',
      faceId: null,
      hatId: 'cap',
      accessoryId: 'scarf',
      updatedAt: Date.parse('2026-12-21T02:00:00Z'),
    });
  });
});

describe('saveLook', () => {
  const input = {
    colorId: 'default',
    faceId: null,
    hatId: 'cap',
    accessoryId: 'scarf',
    sockId: 'red-stripe-socks',
    specialId: null,
  };

  it('AC-CHAR-03 把造型交給資料庫判斷，回傳儲存後的造型', async () => {
    const saved = { ...input, updatedAt: 1797825927480 };
    const { admin, rpc } = fakeRpc(saved);

    await expect(saveLook(admin, USER, input)).resolves.toEqual(saved);
    expect(rpc).toHaveBeenCalledWith('save_character_look', {
      p_user_id: USER,
      p_color_id: 'default',
      p_face_id: null,
      p_hat_id: 'cap',
      p_accessory_id: 'scarf',
      p_sock_id: 'red-stripe-socks',
      p_special_id: null,
    });
  });

  it('AC-CHAR-12 含未擁有的配件時回傳 item_not_owned', async () => {
    const { admin } = fakeRpc({ error: 'item_not_owned' });

    await expect(saveLook(admin, USER, input)).rejects.toMatchObject({
      code: 'item_not_owned',
      status: 403,
    });
  });
});

describe('listColors', () => {
  const colors = [
    {
      id: 'default',
      name: '草綠',
      hex: '#D4F4B0',
      acquire: 'default',
      price: null,
      unlock_rule: null,
      sort_order: 1,
    },
    {
      id: 'sky',
      name: '天空藍',
      hex: '#BFE3FC',
      acquire: 'goal',
      price: 300,
      unlock_rule: { metric: 'activity_count', threshold: 10 },
      sort_order: 2,
    },
    {
      id: 'rainbow',
      name: '彩虹',
      hex: null,
      acquire: 'goal',
      price: 800,
      unlock_rule: { metric: 'goal_streak_days', threshold: 30 },
      sort_order: 6,
    },
  ];

  it('AC-CHAR-04 預設色每個人都有，特殊顏色依本人的擁有狀態', async () => {
    const result = await listColors(
      fakeDb({ character_colors: colors, user_colors: [{ color_id: 'sky' }] }),
    );

    expect(colorListResponseSchema.parse(result).items.map((item) => item.isOwned)).toEqual([
      true,
      true,
      false,
    ]);
    expect(result.items[1]).toMatchObject({
      price: 300,
      unlockRule: { metric: 'activity_count', threshold: 10 },
    });
  });

  it('AC-CHAR-07 目標款附上本人目前的進度，沒有條件的為 null', async () => {
    const result = await listColors(fakeDb({ character_colors: colors }, { activity_count: 7 }));

    expect(result.items.map((item) => item.progress)).toEqual([null, 7, 0]);
  });

  it('條件格式不對時當成沒有條件，不讓列表失敗', async () => {
    const broken = [{ ...colors[1], unlock_rule: { metric: 'unknown' } }];
    const result = await listColors(fakeDb({ character_colors: broken }));

    expect(result.items[0].unlockRule).toBeNull();
  });
});

describe('listAccessories', () => {
  it('AC-SHOP-01 回傳全部配件與本人是否擁有', async () => {
    const result = await listAccessories(
      fakeDb({
        accessories: [
          {
            id: 'cap',
            name: '棒球帽',
            category: 'hat',
            acquire: 'basic',
            price: 90,
            unlock_rule: null,
            sort_order: 1,
          },
          {
            id: 'scarf',
            name: '圍巾',
            category: 'accessory',
            acquire: 'goal',
            price: 150,
            unlock_rule: { metric: 'night_activity_count', threshold: 5 },
            sort_order: 2,
          },
        ],
        user_accessories: [{ accessory_id: 'cap' }],
      }),
    );

    expect(accessoryListResponseSchema.parse(result).items).toMatchObject([
      { id: 'cap', isOwned: true, unlockRule: null },
      { id: 'scarf', isOwned: false, acquire: 'goal', price: 150 },
    ]);
  });
});

describe('listAccessories 活動款', () => {
  const event = {
    id: 'santa-hat',
    name: '聖誕帽',
    category: 'hat',
    acquire: 'event',
    price: 150,
    unlock_rule: { metric: 'event_activity_count', threshold: 5 },
    event_start: '2026-12-01',
    event_end: '2027-01-31',
    sort_order: 11,
  };
  const at = (iso: string) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(iso));
  };
  afterEach(() => vi.useRealTimers());

  it('活動期間內顯示「期間限定」與活動進度', async () => {
    at('2026-12-24T04:00:00Z');
    const result = await listAccessories(
      fakeDb(
        { accessories: [event], profiles: [{ timezone: 'Asia/Taipei' }] },
        { event_activity_count: 3 },
      ),
    );

    expect(accessoryListResponseSchema.parse(result).items).toMatchObject([
      { id: 'santa-hat', isEventActive: true, eventEnd: '2027-01-31', progress: 3 },
    ]);
  });

  it('活動結束後，未擁有的人看不到', async () => {
    at('2027-02-01T04:00:00Z');
    const result = await listAccessories(
      fakeDb({ accessories: [event], profiles: [{ timezone: 'Asia/Taipei' }] }),
    );

    expect(result.items).toEqual([]);
  });

  it('活動結束後，已擁有的照常顯示且不再標示期間限定', async () => {
    at('2027-02-01T04:00:00Z');
    const result = await listAccessories(
      fakeDb({
        accessories: [event],
        user_accessories: [{ accessory_id: 'santa-hat' }],
        profiles: [{ timezone: 'Asia/Taipei' }],
      }),
    );

    expect(result.items).toMatchObject([{ id: 'santa-hat', isOwned: true, isEventActive: false }]);
  });

  it('依使用者時區判斷最後一天：台北已是 2/1，洛杉磯還是 1/31', async () => {
    at('2027-01-31T20:00:00Z');
    const taipei = await listAccessories(
      fakeDb({ accessories: [event], profiles: [{ timezone: 'Asia/Taipei' }] }),
    );
    const la = await listAccessories(
      fakeDb({ accessories: [event], profiles: [{ timezone: 'America/Los_Angeles' }] }),
    );

    expect(taipei.items).toEqual([]);
    expect(la.items).toHaveLength(1);
  });
});

describe('getWallet', () => {
  it('還沒有任何收支時兩種幣都是 0', async () => {
    await expect(getWallet(fakeDb({}))).resolves.toEqual({ coinBalance: 0, gemBalance: 0 });
  });

  it('AC-SHOP-02 回傳本人的餘額', async () => {
    const db = fakeDb({ wallets: [{ coin_balance: 1280, gem_balance: 0 }] });

    await expect(getWallet(db)).resolves.toEqual({ coinBalance: 1280, gemBalance: 0 });
  });
});

describe('listCoinGrants', () => {
  // 記下篩選條件，確認只查那一天
  function fakeGrantsDb(rows: unknown[]) {
    const eq = vi.fn();
    const builder = {
      select: () => builder,
      eq: (...args: unknown[]) => {
        eq(...args);
        return builder;
      },
      order: () => builder,
      returns: async () => ({ data: rows, error: null }),
    };
    return { db: { from: () => builder } as unknown as SupabaseClient, eq };
  }

  it('FR-COIN-01、02 回傳那一天的運動獎勵與目標獎勵', async () => {
    const { db, eq } = fakeGrantsDb([
      { type: 'activity', amount: 10 },
      { type: 'daily_goal', amount: 5 },
    ]);

    const grants = await listCoinGrants(db, '2026-12-23');

    expect(eq).toHaveBeenCalledWith('local_date', '2026-12-23');
    expect(coinGrantListResponseSchema.parse(grants)).toEqual({
      items: [
        { type: 'activity', amount: 10 },
        { type: 'daily_goal', amount: 5 },
      ],
    });
  });

  it('那一天沒有發放時回傳空陣列', async () => {
    const { db } = fakeGrantsDb([]);

    await expect(listCoinGrants(db, '2026-12-23')).resolves.toEqual({ items: [] });
  });
});

describe('purchaseItem', () => {
  const request = { itemKind: 'accessory' as const, itemId: 'cap', requestId: REQUEST };

  it('AC-SHOP-04 購買成功時回傳扣款後的餘額與物品', async () => {
    const { admin, rpc } = fakeRpc({ coinBalance: 1190, gemBalance: 0 });

    const result = await purchaseItem(admin, USER, request);

    expect(purchaseResponseSchema.parse(result)).toEqual({
      wallet: { coinBalance: 1190, gemBalance: 0 },
      itemKind: 'accessory',
      itemId: 'cap',
    });
    expect(rpc).toHaveBeenCalledWith('purchase_character_item', {
      p_user_id: USER,
      p_item_kind: 'accessory',
      p_item_id: 'cap',
      p_request_id: REQUEST,
    });
  });

  it('AC-SHOP-06 荷包蛋不足時回傳 insufficient_coins 與差額', async () => {
    const { admin } = fakeRpc({ error: 'insufficient_coins', shortfall: 90 });

    const error = await purchaseItem(admin, USER, request).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(EndpointError);
    expect(error).toMatchObject({ code: 'insufficient_coins', status: 409, shortfall: 90 });
  });

  it('AC-SHOP-09 已擁有時回傳 already_owned', async () => {
    const { admin } = fakeRpc({ error: 'already_owned' });

    await expect(purchaseItem(admin, USER, request)).rejects.toMatchObject({
      code: 'already_owned',
      status: 409,
      shortfall: undefined,
    });
  });

  it('不存在或不販售的物品回傳 not_found', async () => {
    const { admin } = fakeRpc({ error: 'not_found' });

    await expect(
      purchaseItem(admin, USER, { ...request, itemKind: 'color', itemId: 'default' }),
    ).rejects.toMatchObject({ code: 'not_found', status: 404 });
  });
});

describe('exchangeGems', () => {
  const request = { gems: 40, requestId: REQUEST };

  it('AC-COIN-14 兌換成功時回傳兌換後的餘額', async () => {
    const { admin, rpc } = fakeRpc({ coinBalance: 60, gemBalance: 10 });

    const result = await exchangeGems(admin, USER, request);

    expect(exchangeResponseSchema.parse(result)).toEqual({
      wallet: { coinBalance: 60, gemBalance: 10 },
    });
    expect(rpc).toHaveBeenCalledWith('exchange_gems', {
      p_user_id: USER,
      p_gems: 40,
      p_request_id: REQUEST,
    });
  });

  it('AC-COIN-15 鹹酥雞不足時回傳 insufficient_gems', async () => {
    const { admin } = fakeRpc({ error: 'insufficient_gems' });

    const error = await exchangeGems(admin, USER, request).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(EndpointError);
    expect(error).toMatchObject({ code: 'insufficient_gems', status: 409 });
  });

  it('NFR-COIN-03 同一個請求識別碼換了數量時回傳 conflict', async () => {
    const { admin } = fakeRpc({ error: 'conflict' });

    await expect(exchangeGems(admin, USER, request)).rejects.toMatchObject({
      code: 'conflict',
      status: 409,
    });
  });

  it('資料庫判定數量不對時回傳 invalid_request', async () => {
    const { admin } = fakeRpc({ error: 'invalid_request' });

    await expect(exchangeGems(admin, USER, request)).rejects.toMatchObject({
      code: 'invalid_request',
      status: 400,
    });
  });
});

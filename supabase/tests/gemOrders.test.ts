// #216 鹹酥雞訂單與綠界付款（07-character/shop.md FR-SHOP-07、08、10、11、15，NFR-SHOP-03、04，NFR-COM-02）。
// 資料庫函式 create_gem_order、settle_gem_order，以及訂單與綠界端點。每個情境用自己的帳號。
import { afterAll, describe, expect, it } from 'vitest';

import {
  computeCheckMacValue,
  verifyCheckMacValue,
  type EcpayConfig,
} from '../functions/_shared/ecpay.ts';
import { createApp } from '../functions/api/app.ts';
import { createTestDeps } from './helpers/api.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
const users: TestUser[] = [];

afterAll(async () => {
  await Promise.all(users.map((user) => user.cleanup()));
});

interface GemOrderRow {
  id: string;
  user_id: string;
  gems: number;
  amount_twd: number;
  provider: string;
  provider_order_id: string;
  provider_trade_no: string | null;
  status: string;
  paid_at: string | null;
}

/** 新帳號，鹹酥雞餘額 gems */
async function newUser(gems = 0) {
  const user = await createTestUser();
  users.push(user);
  if (gems > 0) {
    const { error } = await admin.from('wallets').insert({ user_id: user.id, gem_balance: gems });
    if (error) throw error;
  }
  return user;
}

async function createOrder(user: TestUser, gems: number): Promise<GemOrderRow> {
  const { data, error } = await admin.rpc('create_gem_order', { p_user_id: user.id, p_gems: gems });
  if (error) throw error;
  return data as GemOrderRow;
}

async function settle(
  order: GemOrderRow,
  {
    amount = order.amount_twd,
    isSuccess = true,
    tradeNo = `T${order.provider_order_id.slice(2)}`,
  } = {},
) {
  const { data, error } = await admin.rpc('settle_gem_order', {
    p_provider_order_id: order.provider_order_id,
    p_trade_no: tradeNo,
    p_trade_amt: amount,
    p_is_success: isSuccess,
    p_payment_type: 'Credit_CreditCard',
  });
  if (error) throw error;
  return (data as { result: string }).result;
}

async function gemsOf(user: TestUser): Promise<number> {
  const { data, error } = await admin
    .from('wallets')
    .select('gem_balance')
    .eq('user_id', user.id)
    .maybeSingle();
  if (error) throw error;
  return data?.gem_balance ?? 0;
}

async function gemLedgerOf(user: TestUser) {
  const { data, error } = await admin
    .from('wallet_ledger')
    .select('currency, delta, reason, ref_id, balance_after')
    .eq('user_id', user.id)
    .eq('currency', 'gem');
  if (error) throw error;
  return data;
}

async function orderOf(id: string): Promise<GemOrderRow> {
  const { data, error } = await admin.from('gem_orders').select('*').eq('id', id).single();
  if (error) throw error;
  return data as GemOrderRow;
}

async function gemNotificationsOf(user: TestUser) {
  const { data, error } = await admin
    .from('notifications')
    .select('type, channels, title, body, link, scheduled_at')
    .eq('user_id', user.id)
    .eq('type', 'gem_purchase')
    .order('created_at');
  if (error) throw error;
  return data;
}

describe('create_gem_order', () => {
  it('建立 30 個方案：金額 30、待付款、20 碼綠界訂單編號', async () => {
    const user = await newUser();

    const order = await createOrder(user, 30);

    expect(order).toMatchObject({
      user_id: user.id,
      gems: 30,
      amount_twd: 30,
      provider: 'ecpay',
      status: 'pending',
      provider_trade_no: null,
      paid_at: null,
    });
    expect(order.provider_order_id).toMatch(/^DR\d{12}[0-9A-F]{6}$/);
  });

  it('不在五種方案內的數量不能建立', async () => {
    const user = await newUser();

    const { error } = await admin.rpc('create_gem_order', { p_user_id: user.id, p_gems: 40 });

    expect(error).not.toBeNull();
  });

  it('使用者只讀得到自己的訂單（NFR-COM-02）', async () => {
    const owner = await newUser();
    const other = await newUser();
    const order = await createOrder(owner, 30);

    const own = await owner.client.from('gem_orders').select('id').eq('id', order.id);
    const others = await other.client.from('gem_orders').select('id').eq('id', order.id);

    expect(own.data).toEqual([{ id: order.id }]);
    expect(others.data).toEqual([]);
  });

  it('使用者不能自己新增或修改訂單', async () => {
    const user = await newUser();
    const order = await createOrder(user, 30);

    const inserted = await user.client
      .from('gem_orders')
      .insert({ user_id: user.id, gems: 30, amount_twd: 30, provider_order_id: 'DRX' });
    const updated = await user.client
      .from('gem_orders')
      .update({ status: 'paid' })
      .eq('id', order.id);

    expect(inserted.error).not.toBeNull();
    expect(updated.error).not.toBeNull();
    expect((await orderOf(order.id)).status).toBe('pending');
  });
});

describe('settle_gem_order', () => {
  it('AC-SHOP-11 completed payment credits gems', async () => {
    const user = await newUser(12);
    const order = await createOrder(user, 30);

    expect(await settle(order)).toBe('paid');

    expect(await gemsOf(user)).toBe(42);
    expect(await gemLedgerOf(user)).toEqual([
      { currency: 'gem', delta: 30, reason: 'gem_purchase', ref_id: order.id, balance_after: 42 },
    ]);
    const paid = await orderOf(order.id);
    expect(paid.status).toBe('paid');
    expect(paid.provider_trade_no).not.toBeNull();
    expect(paid.paid_at).not.toBeNull();
  });

  it('AC-SHOP-13 duplicate success notification', async () => {
    const user = await newUser(12);
    const order = await createOrder(user, 30);
    await settle(order);

    expect(await settle(order)).toBe('duplicate');

    expect(await gemsOf(user)).toBe(42);
    expect(await gemLedgerOf(user)).toHaveLength(1);
  });

  it('同時收到兩次相同的成功通知只入帳一次（Redelivered notifications credit once）', async () => {
    const user = await newUser(12);
    const order = await createOrder(user, 30);

    const results = await Promise.all([settle(order), settle(order)]);

    expect(results.toSorted()).toEqual(['duplicate', 'paid']);
    expect(await gemsOf(user)).toBe(42);
    expect(await gemLedgerOf(user)).toHaveLength(1);
  });

  it('AC-SHOP-17 amount mismatch', async () => {
    const user = await newUser(12);
    const order = await createOrder(user, 30);

    expect(await settle(order, { amount: 50 })).toBe('amount_mismatch');

    expect(await gemsOf(user)).toBe(12);
    expect((await orderOf(order.id)).status).toBe('pending');
  });

  it('RtnCode 不是 1：訂單改為付款失敗，不入帳', async () => {
    const user = await newUser(12);
    const order = await createOrder(user, 30);

    expect(await settle(order, { isSuccess: false })).toBe('failed');

    expect(await gemsOf(user)).toBe(12);
    expect(await gemLedgerOf(user)).toEqual([]);
    expect((await orderOf(order.id)).status).toBe('failed');
  });

  it('找不到訂單時回 not_found', async () => {
    const { data, error } = await admin.rpc('settle_gem_order', {
      p_provider_order_id: 'DR000000000000NOPE00',
      p_trade_no: 'T1',
      p_trade_amt: 30,
      p_is_success: true,
      p_payment_type: 'Credit_CreditCard',
    });

    expect(error).toBeNull();
    expect(data).toEqual({ result: 'not_found' });
  });
});

// ---------- API：建立與查詢訂單、綠界付款結果通知 ----------

const ecpay: EcpayConfig = {
  merchantId: '3002607',
  hashKey: 'pwFHCqoQZGmho4w6',
  hashIV: 'EkRm7iFT261dpevs',
  env: 'stage',
  paymentUrl: 'https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5',
};
const stageApp = createApp({ ...createTestDeps(), ecpay });
const productionApp = createApp({ ...createTestDeps(), ecpay: { ...ecpay, env: 'production' } });

async function call<T>(app: typeof stageApp, route: string, user?: TestUser, body?: unknown) {
  const [method, path] = route.split(' ') as [string, string];
  const token = user ? (await user.client.auth.getSession()).data.session?.access_token : undefined;
  const response = await app.request(`/api/v1${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  const isJson = (response.headers.get('Content-Type') ?? '').includes('application/json');
  return { status: response.status, body: (isJson ? JSON.parse(text) : text) as T, response };
}

interface CreatedOrder {
  orderId: string;
  action: string;
  fields: Record<string, string>;
}

/** 綠界送來的付款結果通知（https://developers.ecpay.com.tw/2878/ 的欄位），預設為成功 */
async function notification(order: GemOrderRow, overrides: Record<string, string> = {}) {
  const fields: Record<string, string> = {
    MerchantID: '3002607',
    MerchantTradeNo: order.provider_order_id,
    StoreID: '',
    RtnCode: '1',
    RtnMsg: '交易成功',
    TradeNo: `T${order.provider_order_id.slice(2)}`,
    TradeAmt: String(order.amount_twd),
    PaymentDate: '2026/12/25 14:01:00',
    PaymentType: 'Credit_CreditCard',
    PaymentTypeChargeFee: '1',
    TradeDate: '2026/12/25 14:00:00',
    SimulatePaid: '0',
    CustomField1: order.id,
    CustomField2: '',
    CustomField3: '',
    CustomField4: '',
    ...overrides,
  };
  return {
    ...fields,
    CheckMacValue: await computeCheckMacValue(fields, ecpay.hashKey, ecpay.hashIV),
  };
}

async function notify(fields: Record<string, string>, app = stageApp) {
  const response = await app.request('/api/v1/payments/ecpay/notify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields).toString(),
  });
  return {
    status: response.status,
    text: await response.text(),
    type: response.headers.get('Content-Type'),
  };
}

// 05-notification/notification.md FR-NOTI-12：付款成功與失敗在通知中心留一則
describe('購買鹹酥雞通知', () => {
  it('AC-NOTI-15 付款成功：通知中心多一則，點擊前往購買鹹酥雞分頁', async () => {
    const user = await newUser(12);
    await settle(await createOrder(user, 30));

    expect(await gemNotificationsOf(user)).toEqual([
      {
        type: 'gem_purchase',
        channels: ['in_app'],
        title: '購買鹹酥雞完成',
        body: '已購買 30 個鹹酥雞，目前共 42 個',
        link: '/shop?tab=gem',
        scheduled_at: null,
      },
    ]);
  });

  it('AC-NOTI-16 付款失敗：通知說明沒有扣款，鹹酥雞不變', async () => {
    const user = await newUser(12);
    await settle(await createOrder(user, 30), { isSuccess: false });

    expect(await gemNotificationsOf(user)).toMatchObject([
      {
        title: '鹹酥雞付款失敗',
        body: '30 個鹹酥雞付款失敗，沒有扣款，可以重新購買',
        link: '/shop?tab=gem',
      },
    ]);
    expect(await gemsOf(user)).toBe(12);
  });

  it('AC-NOTI-17 同一天第二筆購買也發；重送同一筆的通知不再多', async () => {
    const user = await newUser(12);
    const first = await createOrder(user, 30);
    await settle(first);
    await settle(await createOrder(user, 50));
    await settle(first);

    const failed = await createOrder(user, 100);
    await settle(failed, { isSuccess: false });
    await settle(failed, { isSuccess: false });

    expect((await gemNotificationsOf(user)).map((item) => item.body)).toEqual([
      '已購買 30 個鹹酥雞，目前共 42 個',
      '已購買 50 個鹹酥雞，目前共 92 個',
      '100 個鹹酥雞付款失敗，沒有扣款，可以重新購買',
    ]);
  });

  it('金額不符的通知不發', async () => {
    const user = await newUser();
    await settle(await createOrder(user, 30), { amount: 50 });

    expect(await gemNotificationsOf(user)).toEqual([]);
  });
});

describe('POST /gem-orders', () => {
  it('建立訂單並回傳導向綠界信用卡付款頁的表單欄位', async () => {
    const user = await newUser();

    const { status, body } = await call<CreatedOrder>(stageApp, 'POST /gem-orders', user, {
      gems: 30,
    });

    expect(status).toBe(201);
    expect(body.action).toBe('https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5');
    expect(body.fields).toMatchObject({
      MerchantID: '3002607',
      TotalAmount: '30',
      ChoosePayment: 'Credit',
      CustomField1: body.orderId,
      ClientBackURL: `https://app.example.com/shop?tab=gem&order=${body.orderId}&result=back`,
    });
    expect(body.fields.ReturnURL).toMatch(/\/functions\/v1\/api\/v1\/payments\/ecpay\/notify$/);
    expect(body.fields.OrderResultURL).toMatch(
      /\/functions\/v1\/api\/v1\/payments\/ecpay\/return$/,
    );
    expect(await verifyCheckMacValue(body.fields, ecpay)).toBe(true);
    const order = await orderOf(body.orderId);
    expect(order).toMatchObject({ user_id: user.id, gems: 30, amount_twd: 30, status: 'pending' });
    expect(body.fields.MerchantTradeNo).toBe(order.provider_order_id);
  });

  it('不在五種方案內的數量回 invalid_request', async () => {
    const user = await newUser();

    const { status, body } = await call(stageApp, 'POST /gem-orders', user, { gems: 40 });

    expect(status).toBe(400);
    expect(body).toEqual({ error: { code: 'invalid_request' } });
  });

  it('前端傳來的金額不會被採用（NFR-SHOP-03）', async () => {
    const user = await newUser();

    const { status, body } = await call<CreatedOrder>(stageApp, 'POST /gem-orders', user, {
      gems: 30,
      amountTwd: 1,
    });

    expect(status).toBe(201);
    expect(body.fields.TotalAmount).toBe('30');
  });

  it('綠界設定缺少時回 payment_unavailable，不建立訂單', async () => {
    const user = await newUser();
    const noConfigApp = createApp({ ...createTestDeps(), ecpay: undefined });

    const { status, body } = await call(noConfigApp, 'POST /gem-orders', user, { gems: 30 });

    expect(status).toBe(503);
    expect(body).toEqual({ error: { code: 'payment_unavailable' } });
    const { data } = await admin.from('gem_orders').select('id').eq('user_id', user.id);
    expect(data).toEqual([]);
  });
});

describe('GET /gem-orders/{id}', () => {
  it('回傳本人的訂單狀態', async () => {
    const user = await newUser();
    const order = await createOrder(user, 50);

    const { status, body } = await call(stageApp, `GET /gem-orders/${order.id}`, user);

    expect(status).toBe(200);
    expect(body).toMatchObject({
      id: order.id,
      gems: 50,
      amountTwd: 50,
      status: 'pending',
      paidAt: null,
    });
  });

  it('他人的訂單回 404（NFR-COM-02）', async () => {
    const owner = await newUser();
    const other = await newUser();
    const order = await createOrder(owner, 30);

    const { status, body } = await call(stageApp, `GET /gem-orders/${order.id}`, other);

    expect(status).toBe(404);
    expect(body).toEqual({ error: { code: 'not_found' } });
  });
});

describe('POST /payments/ecpay/notify', () => {
  it('通過驗證的成功通知入帳並回應純文字 1|OK', async () => {
    const user = await newUser(12);
    const order = await createOrder(user, 30);

    const result = await notify(await notification(order));

    expect(result.status).toBe(200);
    expect(result.text).toBe('1|OK');
    expect(result.type).toMatch(/^text\/plain/);
    expect(await gemsOf(user)).toBe(42);
    expect((await orderOf(order.id)).status).toBe('paid');
  });

  it('AC-SHOP-16 invalid check value', async () => {
    const user = await newUser(12);
    const order = await createOrder(user, 30);

    const result = await notify({ ...(await notification(order)), CheckMacValue: 'WRONG' });

    expect(result.status).toBe(400);
    expect(result.text).toBe('0|CheckMacValue Error');
    expect(await gemsOf(user)).toBe(12);
    expect((await orderOf(order.id)).status).toBe('pending');
  });

  it('MerchantID 與設定不符時回應失敗、不入帳', async () => {
    const user = await newUser(12);
    const order = await createOrder(user, 30);

    const result = await notify(await notification(order, { MerchantID: '2000132' }));

    expect(result.status).toBe(400);
    expect(await gemsOf(user)).toBe(12);
  });

  it('正式環境的模擬付款不入帳', async () => {
    const user = await newUser(12);
    const order = await createOrder(user, 30);

    const result = await notify(await notification(order, { SimulatePaid: '1' }), productionApp);

    expect(result.text).toBe('1|OK');
    expect(await gemsOf(user)).toBe(12);
    expect((await orderOf(order.id)).status).toBe('pending');
  });

  it('測試環境的模擬付款入帳', async () => {
    const user = await newUser(12);
    const order = await createOrder(user, 30);

    const result = await notify(await notification(order, { SimulatePaid: '1' }));

    expect(result.text).toBe('1|OK');
    expect(await gemsOf(user)).toBe(42);
  });

  it('金額不符與 RtnCode 不是 1 的通知回 1|OK 但不入帳', async () => {
    const user = await newUser(12);
    const mismatch = await createOrder(user, 30);
    const failed = await createOrder(user, 50);

    const first = await notify(await notification(mismatch, { TradeAmt: '50' }));
    const second = await notify(
      await notification(failed, { RtnCode: '10100058', RtnMsg: '付款失敗' }),
    );

    expect([first.text, second.text]).toEqual(['1|OK', '1|OK']);
    expect(await gemsOf(user)).toBe(12);
    expect((await orderOf(mismatch.id)).status).toBe('pending');
    expect((await orderOf(failed.id)).status).toBe('failed');
  });
});

// 付款流程結束後綠界把瀏覽器帶回這裡（OrderResultURL）：只轉址，入帳只看付款結果通知（FR-SHOP-08）
describe('POST /payments/ecpay/return', () => {
  it('帶著付款成功的結果回來也只轉回商店，訂單仍是待付款、不入帳', async () => {
    const user = await newUser(12);
    const order = await createOrder(user, 30);

    const response = await stageApp.request('/api/v1/payments/ecpay/return', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(await notification(order)).toString(),
    });

    expect(response.status).toBe(303);
    expect(response.headers.get('Location')).toBe(
      `https://app.example.com/shop?tab=gem&order=${order.id}&result=done`,
    );
    expect((await orderOf(order.id)).status).toBe('pending');
    expect(await gemsOf(user)).toBe(12);
    expect(await gemLedgerOf(user)).toEqual([]);
  });
});

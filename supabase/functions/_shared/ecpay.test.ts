import { describe, expect, it } from 'vitest';

import {
  buildCheckoutFields,
  callbackBaseOf,
  computeCheckMacValue,
  ecpayConfigOf,
  ecpayUrlEncode,
  verifyCheckMacValue,
  type EcpayConfig,
} from './ecpay.ts';

// 綠界文件「檢查碼機制」的範例（https://developers.ecpay.com.tw/2902/），用公開測試特店 3002607 的金鑰
const DOC_HASH_KEY = 'pwFHCqoQZGmho4w6';
const DOC_HASH_IV = 'EkRm7iFT261dpevs';
const DOC_PARAMS = {
  TradeDesc: '促銷方案',
  PaymentType: 'aio',
  MerchantTradeDate: '2023/03/12 15:30:23',
  MerchantTradeNo: 'ecpay20230312153023',
  MerchantID: '3002607',
  ReturnURL: 'https://www.ecpay.com.tw/receive.php',
  ItemName: 'Apple iphone 15',
  TotalAmount: '30000',
  ChoosePayment: 'ALL',
  EncryptType: '1',
};
const DOC_CHECK_MAC = '6C51C9E6888DE861FD62FB1DD17029FC742634498FD813DC43D4243B5685B840';

const env = (values: Record<string, string>) => ({ get: (name: string) => values[name] });

const STAGE_ENV = {
  ECPAY_MERCHANT_ID: '3002607',
  ECPAY_HASH_KEY: DOC_HASH_KEY,
  ECPAY_HASH_IV: DOC_HASH_IV,
  ECPAY_ENV: 'stage',
};

const stageConfig: EcpayConfig = {
  merchantId: '3002607',
  hashKey: DOC_HASH_KEY,
  hashIV: DOC_HASH_IV,
  env: 'stage',
  paymentUrl: 'https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5',
};

describe('computeCheckMacValue', () => {
  it('matches the worked example in the ECPay documentation', async () => {
    expect(await computeCheckMacValue(DOC_PARAMS, DOC_HASH_KEY, DOC_HASH_IV)).toBe(DOC_CHECK_MAC);
  });

  it('ignores an existing CheckMacValue field', async () => {
    const withMac = { ...DOC_PARAMS, CheckMacValue: 'ANYTHING' };
    expect(await computeCheckMacValue(withMac, DOC_HASH_KEY, DOC_HASH_IV)).toBe(DOC_CHECK_MAC);
  });
});

describe('ecpayUrlEncode', () => {
  it('follows the .NET column of the ECPay URL encode table and lowercases', () => {
    expect(ecpayUrlEncode('-_.!*()')).toBe('-_.!*()');
    expect(ecpayUrlEncode('a b')).toBe('a+b');
    expect(ecpayUrlEncode("~'")).toBe('%7e%27');
    expect(ecpayUrlEncode('A=B&C/D:E')).toBe('a%3db%26c%2fd%3ae');
  });
});

describe('verifyCheckMacValue', () => {
  it('accepts the documented check value in either letter case', async () => {
    expect(
      await verifyCheckMacValue({ ...DOC_PARAMS, CheckMacValue: DOC_CHECK_MAC }, stageConfig),
    ).toBe(true);
    expect(
      await verifyCheckMacValue(
        { ...DOC_PARAMS, CheckMacValue: DOC_CHECK_MAC.toLowerCase() },
        stageConfig,
      ),
    ).toBe(true);
  });

  it('rejects a changed field or a missing check value', async () => {
    expect(
      await verifyCheckMacValue(
        { ...DOC_PARAMS, TotalAmount: '30001', CheckMacValue: DOC_CHECK_MAC },
        stageConfig,
      ),
    ).toBe(false);
    expect(await verifyCheckMacValue(DOC_PARAMS, stageConfig)).toBe(false);
  });
});

describe('ecpayConfigOf', () => {
  it('reads the stage configuration', () => {
    expect(ecpayConfigOf(env(STAGE_ENV))).toEqual(stageConfig);
  });

  it('uses the production payment URL for ECPAY_ENV=production', () => {
    expect(ecpayConfigOf(env({ ...STAGE_ENV, ECPAY_ENV: 'production' }))?.paymentUrl).toBe(
      'https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5',
    );
  });

  it.each(['ECPAY_MERCHANT_ID', 'ECPAY_HASH_KEY', 'ECPAY_HASH_IV', 'ECPAY_ENV'])(
    'is undefined without %s',
    (name) => {
      expect(ecpayConfigOf(env({ ...STAGE_ENV, [name]: '' }))).toBeUndefined();
    },
  );

  it('is undefined for an unknown ECPAY_ENV', () => {
    expect(ecpayConfigOf(env({ ...STAGE_ENV, ECPAY_ENV: 'test' }))).toBeUndefined();
  });

  it('keeps an https ECPAY_CALLBACK_BASE_URL without the trailing slash', () => {
    const config = ecpayConfigOf(
      env({ ...STAGE_ENV, ECPAY_CALLBACK_BASE_URL: 'https://abc.trycloudflare.com/api/' }),
    );
    expect(config?.callbackBaseUrl).toBe('https://abc.trycloudflare.com/api');
  });

  it('is undefined when ECPAY_CALLBACK_BASE_URL is not https', () => {
    expect(
      ecpayConfigOf(env({ ...STAGE_ENV, ECPAY_CALLBACK_BASE_URL: 'http://localhost:5173/api' })),
    ).toBeUndefined();
  });
});

describe('callbackBaseOf', () => {
  it('defaults to the Supabase function URL', () => {
    expect(callbackBaseOf(stageConfig, 'https://ref.supabase.co')).toBe(
      'https://ref.supabase.co/functions/v1/api',
    );
  });

  it('uses ECPAY_CALLBACK_BASE_URL when set', () => {
    expect(
      callbackBaseOf(
        { ...stageConfig, callbackBaseUrl: 'https://abc.trycloudflare.com/api' },
        'https://ref.supabase.co',
      ),
    ).toBe('https://abc.trycloudflare.com/api');
  });
});

describe('buildCheckoutFields', () => {
  const order = {
    id: '11111111-2222-3333-4444-555555555555',
    providerOrderId: 'DR261225060000ABC123',
    gems: 30,
    amountTwd: 30,
    // 台灣時間 2026/12/25 14:00:00
    createdAt: Date.parse('2026-12-25T06:00:00Z'),
  };
  const urls = {
    returnUrl: 'https://ref.supabase.co/functions/v1/api/v1/payments/ecpay/notify',
    orderResultUrl: 'https://ref.supabase.co/functions/v1/api/v1/payments/ecpay/return',
    clientBackUrl: 'https://app.example/shop?tab=gem&order=11111111&result=back',
  };

  it('builds credit-card AioCheckOut fields with a valid check value', async () => {
    const fields = await buildCheckoutFields(order, stageConfig, urls);

    expect(fields).toMatchObject({
      MerchantID: '3002607',
      MerchantTradeNo: 'DR261225060000ABC123',
      MerchantTradeDate: '2026/12/25 14:00:00',
      PaymentType: 'aio',
      TotalAmount: '30',
      ItemName: '鹹酥雞 30 個',
      ReturnURL: urls.returnUrl,
      OrderResultURL: urls.orderResultUrl,
      ClientBackURL: urls.clientBackUrl,
      ChoosePayment: 'Credit',
      EncryptType: '1',
      CustomField1: order.id,
    });
    expect(fields.TradeDesc).toMatch(/^[^;|`<>&]+$/);
    expect(await verifyCheckMacValue(fields, stageConfig)).toBe(true);
  });
});

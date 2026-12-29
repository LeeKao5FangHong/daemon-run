// 綠界全方位金流（AioCheckOut V5）：設定、檢查碼與付款表單參數（216-ecpay-gem-purchase design.md
// 「綠界模組：檢查碼與付款參數」）。不依賴 Hono 與資料庫，Edge Function 與 Node 測試共用。

export type EcpayEnv = 'stage' | 'production';

export interface EcpayConfig {
  merchantId: string;
  /** 只放後端環境變數（NFR-SHOP-04） */
  hashKey: string;
  hashIV: string;
  env: EcpayEnv;
  /** 付款頁網址，依 env 決定 */
  paymentUrl: string;
  /** 綠界回呼用的公開 API 前綴（ECPAY_CALLBACK_BASE_URL）；沒設定時用 Supabase 函式網址 */
  callbackBaseUrl?: string;
}

const PAYMENT_URLS: Record<EcpayEnv, string> = {
  stage: 'https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5',
  production: 'https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5',
};

/** 讀綠界設定；缺任一必要變數、ECPAY_ENV 不認得、或回呼前綴不是 https 時回傳 undefined */
export function ecpayConfigOf(env: {
  get(name: string): string | undefined;
}): EcpayConfig | undefined {
  const merchantId = env.get('ECPAY_MERCHANT_ID');
  const hashKey = env.get('ECPAY_HASH_KEY');
  const hashIV = env.get('ECPAY_HASH_IV');
  const mode = env.get('ECPAY_ENV');
  if (!merchantId || !hashKey || !hashIV) return undefined;
  if (mode !== 'stage' && mode !== 'production') return undefined;

  const config: EcpayConfig = {
    merchantId,
    hashKey,
    hashIV,
    env: mode,
    paymentUrl: PAYMENT_URLS[mode],
  };
  const rawBase = env.get('ECPAY_CALLBACK_BASE_URL');
  if (rawBase) {
    let base: URL;
    try {
      base = new URL(rawBase);
    } catch {
      return undefined;
    }
    if (base.protocol !== 'https:') return undefined;
    config.callbackBaseUrl = rawBase.replace(/\/+$/, '');
  }
  return config;
}

/** 回呼網址的前綴：外部能連到 api 函式 /api 的位置，後面接 /v1/payments/ecpay/... */
export function callbackBaseOf(config: EcpayConfig, supabaseUrl: string): string {
  return config.callbackBaseUrl ?? `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/api`;
}

/**
 * 綠界的 URL encode：結果要符合文件轉換表的「.NET 編碼(ecpay)」欄（https://developers.ecpay.com.tw/2904/），
 * 再轉小寫。encodeURIComponent 不編碼 - _ . ! ~ * ' ( )，.NET 只不編碼 - _ . ! * ( )，空白為 +。
 */
export function ecpayUrlEncode(value: string): string {
  return encodeURIComponent(value)
    .replace(/%20/g, '+')
    .replace(/~/g, '%7e')
    .replace(/'/g, '%27')
    .toLowerCase();
}

/** 檢查碼：排除 CheckMacValue，參數名稱 A→Z 排序後串接，前後加 HashKey、HashIV，encode、SHA-256、轉大寫 */
export async function computeCheckMacValue(
  params: Record<string, string>,
  hashKey: string,
  hashIV: string,
): Promise<string> {
  const joined = Object.keys(params)
    .filter((key) => key !== 'CheckMacValue')
    .toSorted((a, b) => {
      const left = a.toLowerCase();
      const right = b.toLowerCase();
      return left < right ? -1 : left > right ? 1 : 0;
    })
    .map((key) => `${key}=${params[key]}`)
    .join('&');
  const encoded = ecpayUrlEncode(`HashKey=${hashKey}&${joined}&HashIV=${hashIV}`);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(encoded));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

/** 重算檢查碼並以固定時間比較（不分大小寫）；沒有 CheckMacValue 時不通過 */
export async function verifyCheckMacValue(
  params: Record<string, string>,
  config: Pick<EcpayConfig, 'hashKey' | 'hashIV'>,
): Promise<boolean> {
  const received = params.CheckMacValue;
  if (!received) return false;
  const expected = await computeCheckMacValue(params, config.hashKey, config.hashIV);
  return constantTimeEqual(expected, received.toUpperCase());
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export interface CheckoutOrder {
  id: string;
  providerOrderId: string;
  gems: number;
  amountTwd: number;
  /** epoch ms */
  createdAt: number;
}

export interface CheckoutUrls {
  returnUrl: string;
  orderResultUrl: string;
  clientBackUrl: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** 綠界的 MerchantTradeDate：台灣時間 yyyy/MM/dd HH:mm:ss（台灣沒有夏令時間，固定 UTC+8） */
function taipeiTradeDate(ms: number): string {
  const d = new Date(ms + 8 * 60 * 60 * 1000);
  return `${d.getUTCFullYear()}/${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCDate())} ${pad(
    d.getUTCHours(),
  )}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

/**
 * 導向綠界付款頁的表單欄位（含 CheckMacValue）。第一版只開信用卡；ItemName、TradeDesc 不含
 * 會被綠界 CDN 擋下的字元（; | ` 與 HTML 標籤等，見 https://developers.ecpay.com.tw/2858/）。
 */
export async function buildCheckoutFields(
  order: CheckoutOrder,
  config: EcpayConfig,
  urls: CheckoutUrls,
): Promise<Record<string, string>> {
  const fields: Record<string, string> = {
    MerchantID: config.merchantId,
    MerchantTradeNo: order.providerOrderId,
    MerchantTradeDate: taipeiTradeDate(order.createdAt),
    PaymentType: 'aio',
    TotalAmount: String(order.amountTwd),
    TradeDesc: '鹹酥雞儲值',
    ItemName: `鹹酥雞 ${order.gems} 個`,
    ReturnURL: urls.returnUrl,
    OrderResultURL: urls.orderResultUrl,
    ClientBackURL: urls.clientBackUrl,
    ChoosePayment: 'Credit',
    EncryptType: '1',
    CustomField1: order.id,
  };
  fields.CheckMacValue = await computeCheckMacValue(fields, config.hashKey, config.hashIV);
  return fields;
}

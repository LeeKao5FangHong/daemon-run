// 鹹酥雞訂單與綠界付款（#216；216-ecpay-gem-purchase design.md「鹹酥雞訂單 API」「付款結果通知回應」
// 「返回商店的網址與結果區分」）。入帳只在付款結果通知，返回端點只轉址。
import type { SupabaseClient } from '@supabase/supabase-js';

import {
  buildCheckoutFields,
  callbackBaseOf,
  verifyCheckMacValue,
  type EcpayConfig,
} from '../../_shared/ecpay.ts';
import { EndpointError } from '../../_shared/errors.ts';
import type {
  CreateGemOrderResponse,
  GemOrderResponse,
} from '../../../../src/types/api/character.ts';
import type { ApiDeps } from '../deps.ts';

interface GemOrderRow {
  id: string;
  gems: GemOrderResponse['gems'];
  amount_twd: number;
  provider_order_id: string;
  status: GemOrderResponse['status'];
  created_at: string;
  paid_at: string | null;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 商店的購買鹹酥雞分頁；order、result 讓前端顯示付款結果 */
function shopGemUrl(appUrl: string, orderId?: string, result?: 'back' | 'done'): string {
  const base = `${appUrl}/shop?tab=gem`;
  return orderId && result ? `${base}&order=${orderId}&result=${result}` : base;
}

/** 建立待付款訂單，回傳導向綠界付款頁的表單（FR-SHOP-07）。金額由資料庫依方案決定（NFR-SHOP-03） */
export async function createGemOrder(
  deps: Pick<ApiDeps, 'admin' | 'appUrl' | 'ecpay' | 'url'>,
  userId: string,
  gems: number,
): Promise<CreateGemOrderResponse> {
  const { ecpay, appUrl } = deps;
  if (!ecpay || !appUrl) throw new EndpointError('payment_unavailable');

  const { data, error } = await deps.admin.rpc('create_gem_order', {
    p_user_id: userId,
    p_gems: gems,
  });
  if (error) throw error;
  const order = data as GemOrderRow;

  const callbackBase = callbackBaseOf(ecpay, deps.url);
  const fields = await buildCheckoutFields(
    {
      id: order.id,
      providerOrderId: order.provider_order_id,
      gems: order.gems,
      amountTwd: order.amount_twd,
      createdAt: Date.parse(order.created_at),
    },
    ecpay,
    {
      returnUrl: `${callbackBase}/v1/payments/ecpay/notify`,
      orderResultUrl: `${callbackBase}/v1/payments/ecpay/return`,
      clientBackUrl: shopGemUrl(appUrl, order.id, 'back'),
    },
  );
  return { orderId: order.id, action: ecpay.paymentUrl, fields };
}

/** 本人的訂單；他人或不存在的回 not_found（列級權限只讀得到自己的，NFR-COM-02） */
export async function getGemOrder(db: SupabaseClient, id: string): Promise<GemOrderResponse> {
  const { data, error } = await db
    .from('gem_orders')
    .select('id, gems, amount_twd, status, created_at, paid_at')
    .eq('id', id)
    .maybeSingle<Omit<GemOrderRow, 'provider_order_id'>>();
  if (error) throw error;
  if (!data) throw new EndpointError('not_found');
  return {
    id: data.id,
    gems: data.gems,
    amountTwd: data.amount_twd,
    status: data.status,
    createdAt: Date.parse(data.created_at),
    paidAt: data.paid_at ? Date.parse(data.paid_at) : null,
  };
}

/** 綠界送來的欄位只取字串 */
export function stringFields(body: Record<string, unknown>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(body).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  );
}

async function isFromEcpay(params: Record<string, string>, ecpay: EcpayConfig): Promise<boolean> {
  return params.MerchantID === ecpay.merchantId && (await verifyCheckMacValue(params, ecpay));
}

export interface TextResult {
  status: 200 | 400 | 503;
  body: string;
}

/**
 * gemOrderWebhook：綠界的付款結果通知（FR-SHOP-08、11、15）。檢查碼或特店編號不符回失敗；
 * 其他情況（含重送、金額不符、付款失敗）處理後都回 1|OK，因為重送也不會改變結果。
 * 記錄只寫綠界訂單編號與原因，不寫付款資料（NFR-COM-03）。
 */
export async function handleEcpayNotification(
  deps: Pick<ApiDeps, 'admin' | 'ecpay'>,
  params: Record<string, string>,
): Promise<TextResult> {
  const { ecpay } = deps;
  if (!ecpay) return { status: 503, body: '0|Unavailable' };
  if (!(await isFromEcpay(params, ecpay))) return { status: 400, body: '0|CheckMacValue Error' };

  const providerOrderId = params.MerchantTradeNo ?? '';
  if (params.SimulatePaid === '1' && ecpay.env === 'production') {
    console.warn('ecpay notify: simulated payment ignored in production', providerOrderId);
    return { status: 200, body: '1|OK' };
  }

  const amount = Number(params.TradeAmt);
  const { data, error } = await deps.admin.rpc('settle_gem_order', {
    p_provider_order_id: providerOrderId,
    p_trade_no: params.TradeNo ?? null,
    p_trade_amt: Number.isInteger(amount) ? amount : null,
    p_is_success: params.RtnCode === '1',
    p_payment_type: params.PaymentType ?? null,
  });
  if (error) throw error;
  const { result } = data as { result: string };
  if (result === 'amount_mismatch' || result === 'not_found' || result === 'ignored') {
    console.error(`ecpay notify: ${result}`, providerOrderId);
  }
  return { status: 200, body: '1|OK' };
}

/**
 * 付款流程結束後綠界把瀏覽器帶回這裡（OrderResultURL）。驗過檢查碼才帶上訂單，讓前端查狀態；
 * 不改訂單，入帳只看付款結果通知。沒有 APP_URL 時回 undefined。
 */
export async function ecpayReturnLocation(
  deps: Pick<ApiDeps, 'appUrl' | 'ecpay'>,
  params: Record<string, string>,
): Promise<string | undefined> {
  const { appUrl, ecpay } = deps;
  if (!appUrl) return undefined;
  const orderId = params.CustomField1;
  if (ecpay && orderId && UUID_PATTERN.test(orderId) && (await isFromEcpay(params, ecpay))) {
    return shopGemUrl(appUrl, orderId, 'done');
  }
  return shopGemUrl(appUrl);
}

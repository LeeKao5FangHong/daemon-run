// /api/v1/gem-orders、/payments/ecpay：鹹酥雞訂單與綠界付款（#216）。
// 綠界的兩個端點由綠界伺服器或瀏覽器跨站送來表單，不用登入、不檢查 X-Requested-With，改用檢查碼驗證。
import { createRoute, z } from '@hono/zod-openapi';

import {
  createGemOrderRequestSchema,
  createGemOrderResponseSchema,
  gemOrderSchema,
} from '../../../../src/types/api/character.ts';
import { idParamSchema } from '../../../../src/types/api/common.ts';
import type { ApiDeps } from '../deps.ts';
import { createRouter, errorResponses, jsonBody, jsonResponse, signedIn } from '../openapi.ts';
import {
  createGemOrder,
  ecpayReturnLocation,
  getGemOrder,
  handleEcpayNotification,
  stringFields,
} from '../services/gemOrders.ts';
import { requireSession } from '../session.ts';

const shopTags = ['商店'];
const paymentTags = ['綠界'];

const formBody = {
  required: true,
  description: '綠界送來的欄位（application/x-www-form-urlencoded）',
  content: {
    'application/x-www-form-urlencoded': { schema: z.record(z.string(), z.string()) },
  },
} as const;

const textResponse = (description: string) =>
  ({ description, content: { 'text/plain': { schema: z.string() } } }) as const;

export function registerGemOrderRoutes(deps: ApiDeps) {
  const router = createRouter();
  const auth = requireSession(deps);

  router.openapi(
    createRoute({
      method: 'post',
      path: '/gem-orders',
      tags: shopTags,
      summary: '建立鹹酥雞訂單',
      description: [
        '建立待付款的鹹酥雞訂單，回傳導向綠界付款頁的表單：前端以表單 POST 把 fields 送到 action（FR-SHOP-07）。',
        '金額由方案決定（1 元 = 1 個），不採用前端傳來的金額（NFR-SHOP-03）。第一版只開信用卡付款。',
        '入帳以綠界的付款結果通知為準（FR-SHOP-08）。綠界設定或 APP_URL 缺少時回 payment_unavailable。',
      ].join('\n\n'),
      security: signedIn,
      middleware: [auth] as const,
      request: { body: jsonBody(createGemOrderRequestSchema) },
      responses: {
        201: jsonResponse(createGemOrderResponseSchema, '新訂單與綠界付款表單'),
        ...errorResponses('unauthorized', 'invalid_request', 'payment_unavailable'),
      },
    }),
    async (c) => {
      const { userId } = c.get('session');
      return c.json(await createGemOrder(deps, userId, c.req.valid('json').gems), 201);
    },
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/gem-orders/{id}',
      tags: shopTags,
      summary: '鹹酥雞訂單狀態',
      description:
        '本人的訂單狀態；從綠界返回商店後用它判斷成功、處理中或付款失敗（FR-SHOP-08、NFR-SHOP-05）。他人或不存在的訂單回 not_found（NFR-COM-02）。',
      security: signedIn,
      middleware: [auth] as const,
      request: { params: idParamSchema },
      responses: {
        200: jsonResponse(gemOrderSchema, '訂單'),
        ...errorResponses('unauthorized', 'invalid_request', 'not_found'),
      },
    }),
    async (c) => c.json(await getGemOrder(c.get('session').db, c.req.valid('param').id), 200),
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/payments/ecpay/notify',
      tags: paymentTags,
      summary: '綠界付款結果通知',
      description: [
        '綠界伺服器送來的付款結果（ReturnURL），不用登入，以檢查碼驗證（FR-SHOP-15、NFR-SHOP-04）。',
        '檢查碼或特店編號不符回 400 與 0|CheckMacValue Error。其餘回純文字 1|OK：通過驗證且 RtnCode 為 1 時入帳；同一訂單重送只入帳一次（FR-SHOP-11）；金額不符、正式環境的模擬付款不入帳；RtnCode 不是 1 時訂單改為付款失敗。',
      ].join('\n\n'),
      request: { body: formBody },
      responses: {
        200: textResponse('1|OK'),
        400: textResponse('0|CheckMacValue Error：檢查碼或特店編號不符'),
        503: textResponse('綠界設定缺少'),
      },
    }),
    async (c) => {
      const params = stringFields(await c.req.parseBody());
      const result = await handleEcpayNotification(deps, params);
      return c.text(result.body, result.status);
    },
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/payments/ecpay/return',
      tags: paymentTags,
      summary: '綠界付款完成返回',
      description:
        '付款流程結束後綠界把瀏覽器帶回這裡（OrderResultURL），以 303 轉到商店的購買鹹酥雞分頁。檢查碼正確時帶上訂單（result=done），前端再查訂單狀態；這裡不改訂單、不入帳。',
      request: { body: formBody },
      responses: {
        303: { description: '轉到前端商店' },
        503: textResponse('APP_URL 缺少'),
      },
    }),
    async (c) => {
      const params = stringFields(await c.req.parseBody());
      const location = await ecpayReturnLocation(deps, params);
      if (!location) return c.text('0|Unavailable', 503);
      return c.redirect(location, 303);
    },
  );

  return router;
}

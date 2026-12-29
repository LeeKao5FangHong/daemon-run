// /api/v1/character、/wallet、/shop：角色造型、顏色與配件目錄、荷包蛋餘額與發放紀錄、購買（#142）、
// 鹹酥雞兌換（#266）。
import { createRoute } from '@hono/zod-openapi';

import {
  accessoryListResponseSchema,
  characterLookSchema,
  coinGrantListQuerySchema,
  coinGrantListResponseSchema,
  colorListResponseSchema,
  exchangeRequestSchema,
  exchangeResponseSchema,
  purchaseRequestSchema,
  purchaseResponseSchema,
  saveLookRequestSchema,
  walletSchema,
} from '../../../../src/types/api/character.ts';
import type { ApiDeps } from '../deps.ts';
import { createRouter, errorResponses, jsonBody, jsonResponse, signedIn } from '../openapi.ts';
import {
  exchangeGems,
  getLook,
  getWallet,
  listAccessories,
  listCoinGrants,
  listColors,
  purchaseItem,
  saveLook,
} from '../services/character.ts';
import { requireSession } from '../session.ts';

const characterTags = ['角色'];
const shopTags = ['商店'];

export function registerCharacterRoutes(deps: ApiDeps) {
  const router = createRouter();
  const auth = requireSession(deps);

  router.openapi(
    createRoute({
      method: 'get',
      path: '/character/look',
      tags: characterTags,
      summary: '目前造型',
      description:
        '吉祥物目前的顏色與三類配件（FR-CHAR-09）。沒有儲存過時回傳預設色、三類都不佩戴（FR-CHAR-06）。',
      security: signedIn,
      middleware: [auth] as const,
      responses: {
        200: jsonResponse(characterLookSchema, '目前造型'),
        ...errorResponses('unauthorized'),
      },
    }),
    async (c) => c.json(await getLook(c.get('session').db), 200),
  );

  router.openapi(
    createRoute({
      method: 'put',
      path: '/character/look',
      tags: characterTags,
      summary: '儲存造型',
      description:
        '顏色與每個配件都要已擁有，配件要放在自己的類別；不符時回傳 item_not_owned，造型不變（FR-CHAR-05、14）。預設色每個人都有。',
      security: signedIn,
      middleware: [auth] as const,
      request: { body: jsonBody(saveLookRequestSchema) },
      responses: {
        200: jsonResponse(characterLookSchema, '儲存後的造型'),
        ...errorResponses('unauthorized', 'invalid_request', 'item_not_owned'),
      },
    }),
    async (c) => {
      const { userId } = c.get('session');
      return c.json(await saveLook(deps.admin, userId, c.req.valid('json')), 200);
    },
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/character/colors',
      tags: characterTags,
      summary: '顏色列表',
      description:
        '上架中的全部顏色（含未擁有的）與本人是否擁有，依 sortOrder 排序（FR-CHAR-04）。',
      security: signedIn,
      middleware: [auth] as const,
      responses: {
        200: jsonResponse(colorListResponseSchema, '顏色列表'),
        ...errorResponses('unauthorized'),
      },
    }),
    async (c) => c.json(await listColors(c.get('session').db), 200),
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/character/accessories',
      tags: characterTags,
      summary: '配件列表',
      description:
        '上架中的全部配件（含未擁有的）與本人是否擁有，依類別與 sortOrder 排序（FR-CHAR-04、FR-SHOP-01、02）。',
      security: signedIn,
      middleware: [auth] as const,
      responses: {
        200: jsonResponse(accessoryListResponseSchema, '配件列表'),
        ...errorResponses('unauthorized'),
      },
    }),
    async (c) => c.json(await listAccessories(c.get('session').db), 200),
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/wallet',
      tags: shopTags,
      summary: '餘額',
      description: '荷包蛋與鹹酥雞的餘額（FR-SHOP-03）。還沒有任何收支時都是 0。',
      security: signedIn,
      middleware: [auth] as const,
      responses: {
        200: jsonResponse(walletSchema, '餘額'),
        ...errorResponses('unauthorized'),
      },
    }),
    async (c) => c.json(await getWallet(c.get('session').db), 200),
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/wallet/grants',
      tags: shopTags,
      summary: '某一天的荷包蛋發放紀錄',
      description: [
        '指定日期（紀錄的 localDate）本人得到的運動獎勵與目標獎勵（FR-COIN-01、02），同一天同一種最多一筆（NFR-COIN-01）。',
        '每週目標獎勵（FR-COIN-28）列在那一週的週一，同一週最多一筆。',
        '荷包蛋在新增紀錄時發放，首頁用它判斷今天的目標獎勵、本週的每週目標獎勵發了沒：目標獎勵要當天合計達到 10 分鐘加上每日目標，與首頁的「已達成」不同（FR-COIN-06）。',
      ].join('\n\n'),
      security: signedIn,
      middleware: [auth] as const,
      request: { query: coinGrantListQuerySchema },
      responses: {
        200: jsonResponse(coinGrantListResponseSchema, '那一天的發放紀錄'),
        ...errorResponses('unauthorized', 'invalid_request'),
      },
    }),
    async (c) => c.json(await listCoinGrants(c.get('session').db, c.req.valid('query').date), 200),
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/shop/purchases',
      tags: shopTags,
      summary: '購買配件或顏色',
      description: [
        '用荷包蛋購買一件配件或一種特殊顏色；價格與餘額由後端判定，扣款、流水與擁有在同一個交易寫入（FR-SHOP-04、05、10，FR-COIN-10）。',
        '同一個 requestId 重送時回傳目前餘額，不重複扣款（NFR-SHOP-02）；同一個 requestId 換成別的物品回傳 conflict。',
        '不存在或不販售（預設色）回傳 not_found；已擁有回傳 already_owned；餘額不足回傳 insufficient_coins 與 shortfall（FR-SHOP-06、09）。',
      ].join('\n\n'),
      security: signedIn,
      middleware: [auth] as const,
      request: { body: jsonBody(purchaseRequestSchema) },
      responses: {
        200: jsonResponse(purchaseResponseSchema, '購買後的餘額'),
        ...errorResponses(
          'unauthorized',
          'invalid_request',
          'not_found',
          'already_owned',
          'insufficient_coins',
          'conflict',
        ),
      },
    }),
    async (c) => {
      const { userId } = c.get('session');
      return c.json(await purchaseItem(deps.admin, userId, c.req.valid('json')), 200);
    },
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/shop/exchanges',
      tags: shopTags,
      summary: '鹹酥雞兌換荷包蛋',
      description: [
        '用鹹酥雞換荷包蛋，只能單向；匯率 1:1 由後端決定。數量為 1 個以上的整數，不超過鹹酥雞餘額（FR-COIN-09、NFR-COIN-04）。',
        '扣鹹酥雞、加荷包蛋與兩筆流水（reason 都是 exchange，refId 都是 requestId）在同一個交易寫入；同一個 requestId 重送時回傳目前餘額，只兌換一次（NFR-COIN-03）。同一個 requestId 換了數量或用在別的操作回傳 conflict。',
        '鹹酥雞不足回傳 insufficient_gems，餘額不變。兌換來的荷包蛋不算進煎蛋的累計（FR-COIN-27）。',
      ].join('\n\n'),
      security: signedIn,
      middleware: [auth] as const,
      request: { body: jsonBody(exchangeRequestSchema) },
      responses: {
        200: jsonResponse(exchangeResponseSchema, '兌換後的餘額'),
        ...errorResponses('unauthorized', 'invalid_request', 'insufficient_gems', 'conflict'),
      },
    }),
    async (c) => {
      const { userId } = c.get('session');
      return c.json(await exchangeGems(deps.admin, userId, c.req.valid('json')), 200);
    },
  );

  return router;
}

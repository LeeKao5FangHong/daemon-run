// /api/v1/me/access-keys：個人存取金鑰的建立、列表、撤銷（#247）。
// 只有本人登入（Cookie 或 Supabase 的 Bearer）能管理；金鑰本身不能管理金鑰。
import { createRoute } from '@hono/zod-openapi';

import {
  accessKeyListResponseSchema,
  accessKeyLogListResponseSchema,
  createAccessKeyRequestSchema,
  createAccessKeyResponseSchema,
} from '../../../../src/types/api/accessKeys.ts';
import { idParamSchema } from '../../../../src/types/api/common.ts';
import type { ApiDeps } from '../deps.ts';
import {
  createRouter,
  errorResponses,
  jsonBody,
  jsonResponse,
  noContent,
  signedIn,
} from '../openapi.ts';
import { listAccessKeyLogs } from '../services/accessKeyLogs.ts';
import { createAccessKey, listAccessKeys, revokeAccessKey } from '../services/accessKeys.ts';
import { requestDeps, requireUserSession } from '../session.ts';

const tags = ['個人存取金鑰'];

export function registerAccessKeyRoutes(deps: ApiDeps) {
  const router = createRouter();
  const auth = requireUserSession(deps);

  router.openapi(
    createRoute({
      method: 'get',
      path: '/me/access-keys',
      tags,
      summary: '個人存取金鑰列表',
      description:
        '本人的金鑰，最新建立的在前。只有名稱、前綴、可讀範圍、建立時間、到期時間、最後使用時間，不含金鑰本身。已過期的仍會列出（expiresAt 早於現在），可撤銷清除。',
      security: signedIn,
      middleware: [auth] as const,
      responses: {
        200: jsonResponse(accessKeyListResponseSchema, '金鑰列表'),
        ...errorResponses('unauthorized', 'access_key_forbidden'),
      },
    }),
    async (c) => c.json({ items: await listAccessKeys(c.get('session').db) }, 200),
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/me/access-keys',
      tags,
      summary: '建立個人存取金鑰',
      description:
        '回應的 key 是金鑰明文，只出現這一次，之後無法再取得（資料庫只存雜湊）。以 `Authorization: Bearer <key>` 使用；金鑰只能用 GET，並且只能讀建立時勾選的範圍（scopes，至少一項，沒帶為全部）：records 運動紀錄（列表、詳情、最長距離）、trends 趨勢、tags 標籤；範圍外、寫入、金鑰管理，以及個人資料、通知、好友、荷包蛋與角色、徽章、已刪除的紀錄等其他端點一律回傳 access_key_forbidden。紀錄回應本來就不含 GPS 座標。有效期限 1、3、15、30、60、90 天或不過期（預設 90 天）；每人最多 10 把。要帶目前的登入密碼（password），錯誤回傳 invalid_password。建立後會寄通知信並新增一則 App 內安全通知。',
      security: signedIn,
      middleware: [auth] as const,
      request: { body: jsonBody(createAccessKeyRequestSchema) },
      responses: {
        201: jsonResponse(createAccessKeyResponseSchema, '新建立的金鑰（含明文，只這一次）'),
        ...errorResponses(
          'unauthorized',
          'access_key_forbidden',
          'invalid_request',
          'access_key_limit_reached',
          'invalid_password',
          'rate_limited',
        ),
      },
    }),
    async (c) =>
      c.json(
        await createAccessKey(requestDeps(deps, c), c.get('session'), c.req.valid('json')),
        201,
      ),
  );

  router.openapi(
    createRoute({
      method: 'delete',
      path: '/me/access-keys/{id}',
      tags,
      summary: '撤銷個人存取金鑰',
      description:
        '立即失效，無法復原。不是本人的金鑰回傳 not_found。撤銷後會寄通知信並新增一則 App 內安全通知（只有金鑰名稱、時間與裝置）。',
      security: signedIn,
      middleware: [auth] as const,
      request: { params: idParamSchema },
      responses: {
        204: noContent,
        ...errorResponses('unauthorized', 'access_key_forbidden', 'invalid_request', 'not_found'),
      },
    }),
    async (c) => {
      await revokeAccessKey(requestDeps(deps, c), c.get('session'), c.req.valid('param').id);
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/me/access-keys/{id}/logs',
      tags,
      summary: '個人存取金鑰最近的呼叫',
      description:
        '這把金鑰最近 100 次呼叫，最新的在前：時間、方法、路徑（不含查詢參數）、狀態碼與遮蔽後的來源。成功、被擋（403）與太頻繁（429）都會記；不記金鑰、請求內容與回應內容。不是本人的金鑰回傳 not_found。',
      security: signedIn,
      middleware: [auth] as const,
      request: { params: idParamSchema },
      responses: {
        200: jsonResponse(accessKeyLogListResponseSchema, '最近的呼叫'),
        ...errorResponses('unauthorized', 'access_key_forbidden', 'invalid_request', 'not_found'),
      },
    }),
    async (c) =>
      c.json({ items: await listAccessKeyLogs(c.get('session').db, c.req.valid('param').id) }, 200),
  );

  return router;
}

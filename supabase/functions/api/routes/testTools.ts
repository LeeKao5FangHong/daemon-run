// /api/v1/test/*：只給開發、驗證環境手動測試用的工具，正式環境不註冊（沒有設定 ENABLE_TEST_ENDPOINTS=true 時路由不存在）。
import { createRoute } from '@hono/zod-openapi';

import type { ApiDeps } from '../deps.ts';
import { createRouter, errorResponses, noContent, signedIn } from '../openapi.ts';
import { clearMyBadges } from '../services/testTools.ts';
import { requireSession } from '../session.ts';

export function registerTestToolRoutes(deps: ApiDeps) {
  const router = createRouter();
  const auth = requireSession(deps);

  router.openapi(
    createRoute({
      method: 'delete',
      path: '/test/badges',
      tags: ['測試工具'],
      summary: '清除自己的徽章（只在開發、驗證環境）',
      description:
        '刪掉目前登入者的所有徽章取得紀錄與進度，之後再新增運動紀錄會重新判斷、重新取得。只影響本人，不動別人，也不動通知與發放紀錄。正式環境沒有這支 API。',
      security: signedIn,
      middleware: [auth] as const,
      responses: { 204: noContent, ...errorResponses('unauthorized') },
    }),
    async (c) => {
      await clearMyBadges(deps.admin, c.get('session').userId);
      return c.body(null, 204);
    },
  );

  return router;
}

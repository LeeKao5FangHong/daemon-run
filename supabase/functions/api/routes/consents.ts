// /api/v1/me/consents：同意條款（01-member/consent.md）。
import { createRoute } from '@hono/zod-openapi';

import { agreeRequestSchema, agreeResponseSchema } from '../../../../src/types/api/consents.ts';
import type { ApiDeps } from '../deps.ts';
import { createRouter, errorResponses, jsonBody, jsonResponse, signedIn } from '../openapi.ts';
import { pendingConsentsOf, recordConsents } from '../services/consents.ts';
import { requireSession } from '../session.ts';

export function registerConsentRoutes(deps: ApiDeps) {
  const router = createRouter();

  router.openapi(
    createRoute({
      method: 'post',
      path: '/me/consents',
      tags: ['個人資料與帳號'],
      summary: '同意條款',
      description:
        '記錄本人同意的條款與版本，時間由後端產生；同一版重複送出只留第一筆（FR-CONS-04）。任一筆不是目前版本時整個不記錄，回傳 terms_outdated（FR-CONS-09）。',
      security: signedIn,
      middleware: [requireSession(deps)] as const,
      request: { body: jsonBody(agreeRequestSchema) },
      responses: {
        200: jsonResponse(agreeResponseSchema, '還需要同意的條款'),
        ...errorResponses('unauthorized', 'invalid_request', 'terms_outdated'),
      },
    }),
    async (c) => {
      const { userId } = c.get('session');
      await recordConsents(deps.admin, userId, c.req.valid('json').consents);
      return c.json({ pendingConsents: await pendingConsentsOf(deps.admin, userId) }, 200);
    },
  );

  return router;
}

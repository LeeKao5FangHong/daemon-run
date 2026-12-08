// /api/v1/notifications、/api/v1/badges：通知中心與徽章列表（FR-NOTI-01..03、FR-BADGE-01..03）。
import { createRoute } from '@hono/zod-openapi';

import { idParamSchema } from '../../../../src/types/api/common.ts';
import {
  badgeListQuerySchema,
  badgeListResponseSchema,
  notificationListQuerySchema,
  notificationListResponseSchema,
} from '../../../../src/types/api/notifications.ts';
import type { ApiDeps } from '../deps.ts';
import { createRouter, errorResponses, jsonResponse, noContent, signedIn } from '../openapi.ts';
import { listBadges } from '../services/badges.ts';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notifications.ts';
import { requireSession } from '../session.ts';

export function registerNotificationRoutes(deps: ApiDeps) {
  const router = createRouter();
  const auth = requireSession(deps);

  router.openapi(
    createRoute({
      method: 'get',
      path: '/notifications',
      tags: ['通知'],
      summary: '通知列表與未讀數',
      description: '新到舊，只列 App 內通知（FR-NOTI-01）。',
      security: signedIn,
      middleware: [auth] as const,
      request: { query: notificationListQuerySchema },
      responses: {
        200: jsonResponse(notificationListResponseSchema, '通知列表'),
        ...errorResponses('unauthorized', 'invalid_request'),
      },
    }),
    async (c) => c.json(await listNotifications(c.get('session').db, c.req.valid('query')), 200),
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/notifications/read-all',
      tags: ['通知'],
      summary: '全部標為已讀',
      description: 'FR-NOTI-03',
      security: signedIn,
      middleware: [auth] as const,
      responses: { 204: noContent, ...errorResponses('unauthorized') },
    }),
    async (c) => {
      await markAllNotificationsRead(c.get('session').db);
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/notifications/{id}/read',
      tags: ['通知'],
      summary: '標為已讀',
      description: 'FR-NOTI-02',
      security: signedIn,
      middleware: [auth] as const,
      request: { params: idParamSchema },
      responses: { 204: noContent, ...errorResponses('unauthorized', 'not_found') },
    }),
    async (c) => {
      await markNotificationRead(c.get('session').db, c.req.valid('param').id);
      return c.body(null, 204);
    },
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/badges',
      tags: ['徽章'],
      summary: '徽章列表',
      description:
        '上架中的徽章與本人取得時間（FR-BADGE-01..03）。progress 等徽章規則（#38）完成後才有值。',
      security: signedIn,
      middleware: [auth] as const,
      request: { query: badgeListQuerySchema },
      responses: {
        200: jsonResponse(badgeListResponseSchema, '徽章列表'),
        ...errorResponses('unauthorized'),
      },
    }),
    async (c) => {
      const { db, userId } = c.get('session');
      return c.json(await listBadges(db, userId, c.req.valid('query').q), 200);
    },
  );

  return router;
}

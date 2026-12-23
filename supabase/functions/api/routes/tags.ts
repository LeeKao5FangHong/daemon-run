// /api/v1/tags：本人的標籤搜尋、建立、刪除（FR-REC-15、FR-EDIT-12）。
import { createRoute } from '@hono/zod-openapi';

import {
  createTagRequestSchema,
  tagListQuerySchema,
  tagListResponseSchema,
  tagSchema,
} from '../../../../src/types/api/activities.ts';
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
import { createTag, deleteTag, listTags } from '../services/tags.ts';
import { requireSession } from '../session.ts';

const tags = ['標籤'];

export function registerTagRoutes(deps: ApiDeps) {
  const router = createRouter();
  const auth = requireSession(deps);

  router.openapi(
    createRoute({
      method: 'get',
      path: '/tags',
      tags,
      summary: '標籤列表',
      description:
        '本人的標籤，最近使用的在前（沒用過的排後面）；q 不分英文大小寫、名稱包含即符合（FR-REC-15）。',
      security: signedIn,
      middleware: [auth] as const,
      request: { query: tagListQuerySchema },
      responses: {
        200: jsonResponse(tagListResponseSchema, '標籤列表'),
        ...errorResponses('unauthorized', 'invalid_request'),
      },
    }),
    async (c) => c.json(await listTags(c.get('session').db, c.req.valid('query').q), 200),
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/tags',
      tags,
      summary: '建立標籤',
      description:
        '名稱去掉前後空白後 1–20 字。已有同名（不分英文大小寫）時回傳既有標籤（200），否則建立（201）。建立後不能改名（FR-REC-15）。',
      security: signedIn,
      middleware: [auth] as const,
      request: { body: jsonBody(createTagRequestSchema) },
      responses: {
        200: jsonResponse(tagSchema, '既有的同名標籤'),
        201: jsonResponse(tagSchema, '新建立的標籤'),
        ...errorResponses('unauthorized', 'invalid_request'),
      },
    }),
    async (c) => {
      const { tag, created } = await createTag(
        deps.admin,
        c.get('session').userId,
        c.req.valid('json').name,
      );
      return created ? c.json(tag, 201) : c.json(tag, 200);
    },
  );

  router.openapi(
    createRoute({
      method: 'delete',
      path: '/tags/{id}',
      tags,
      summary: '刪除標籤',
      description: '從所有紀錄移除這個標籤，紀錄本身保留（FR-EDIT-12）。不產生編修紀錄。',
      security: signedIn,
      middleware: [auth] as const,
      request: { params: idParamSchema },
      responses: {
        204: noContent,
        ...errorResponses('unauthorized', 'invalid_request', 'not_found'),
      },
    }),
    async (c) => {
      await deleteTag(deps.admin, c.get('session').userId, c.req.valid('param').id);
      return c.body(null, 204);
    },
  );

  return router;
}

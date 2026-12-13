// /api/v1/activities：紀錄的寫入與讀取。
import { createRoute } from '@hono/zod-openapi';

import { EndpointError } from '../../_shared/errors.ts';
import { MAX_GPX_BYTES } from '../../_shared/gpx.ts';
import {
  activityDetailResponseSchema,
  activityListQuerySchema,
  activityListResponseSchema,
  activityStateActionSchema,
  activityStateRequestSchema,
  changedActivityResponseSchema,
  createdActivityResponseSchema,
  createGpsActivityRequestSchema,
  createManualActivityRequestSchema,
  deletedActivityListResponseSchema,
  importGpxRequestSchema,
  titleSchema,
  updateActivityRequestSchema,
} from '../../../../src/types/api/activities.ts';
import { idParamSchema, uuidSchema } from '../../../../src/types/api/common.ts';
import { activityTypeSchema, moodSchema } from '../../../../src/types/enums.ts';
import type { ApiDeps } from '../deps.ts';
import {
  createRouter,
  errorResponses,
  jsonBody,
  jsonResponse,
  multipartBody,
  signedIn,
} from '../openapi.ts';
import {
  getActivityDetail,
  listActivities,
  listDeletedActivities,
} from '../services/activityReads.ts';
import {
  createManualActivity,
  importGpxActivity,
  setActivityState,
  updateActivity,
  uploadGpsActivity,
} from '../services/activityWrites.ts';
import { requireSession } from '../session.ts';

const tags = ['紀錄'];
/** multipart 的欄位與邊界字串另外佔用的空間 */
const MULTIPART_OVERHEAD_BYTES = 64 * 1024;

export function registerActivityRoutes(deps: ApiDeps) {
  const router = createRouter();
  const auth = requireSession(deps);

  router.openapi(
    createRoute({
      method: 'get',
      path: '/activities',
      tags,
      summary: '紀錄列表',
      description:
        '新到舊、每頁預設 20 筆，不含已刪除；預設不含已隱藏（FR-HIST-01..04）。tagIds 篩選有任一標籤的紀錄（FR-HIST-08）；項目含標題與心情，不含標籤（FR-HIST-09）。',
      security: signedIn,
      middleware: [auth] as const,
      request: { query: activityListQuerySchema },
      responses: {
        200: jsonResponse(activityListResponseSchema, '紀錄列表'),
        ...errorResponses('unauthorized', 'invalid_request'),
      },
    }),
    async (c) => {
      const query = c.req.valid('query');
      const result = await listActivities(c.get('session').db, {
        type: query.type,
        tagIds: parseTagIds(query.tagIds),
        includeHidden: query.includeHidden === 'true',
        cursor: query.cursor,
        limit: query.limit,
      });
      return c.json(result, 200);
    },
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/activities/deleted',
      tags,
      summary: '最近刪除',
      description: '刪除未滿 30 天、還能還原的紀錄（FR-EDIT-08）。',
      security: signedIn,
      middleware: [auth] as const,
      responses: {
        200: jsonResponse(deletedActivityListResponseSchema, '最近刪除的紀錄'),
        ...errorResponses('unauthorized'),
      },
    }),
    async (c) => c.json(await listDeletedActivities(c.get('session').db), 200),
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/activities/{id}',
      tags,
      summary: '紀錄詳情',
      description:
        '紀錄（含標題、心情、標籤）、熱量明細、區段與編修紀錄（FR-DTL-01..04、FR-HIST-09）。他人或已刪除的紀錄回傳 not_found。',
      security: signedIn,
      middleware: [auth] as const,
      request: { params: idParamSchema },
      responses: {
        200: jsonResponse(activityDetailResponseSchema, '紀錄詳情'),
        ...errorResponses('unauthorized', 'not_found', 'invalid_request'),
      },
    }),
    async (c) => c.json(await getActivityDetail(c.get('session').db, c.req.valid('param').id), 200),
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/activities/manual',
      tags,
      summary: '新增手動紀錄',
      description:
        '時長至少 10 分鐘（FR-REC-01、04）。沒帶標題時存預設標題「{時段}的{活動類型}」（FR-REC-13）；可帶心情與本人的標籤（FR-REC-14、15）。回應含打破的個人紀錄（FR-TRD-05）。',
      security: signedIn,
      middleware: [auth] as const,
      request: { body: jsonBody(createManualActivityRequestSchema) },
      responses: {
        200: jsonResponse(createdActivityResponseSchema, '已建立並計算'),
        ...errorResponses(
          'unauthorized',
          'invalid_request',
          'duration_too_short',
          'profile_required',
        ),
      },
    }),
    async (c) => {
      const { userId } = c.get('session');
      return c.json(await createManualActivity(deps.admin, userId, c.req.valid('json')), 200);
    },
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/activities/gps',
      tags,
      summary: '上傳 GPS 即時紀錄',
      description:
        '結束 GPS 即時紀錄時一次上傳整段軌跡、暫停時段與結束原因（FR-REC-16..19、22）。id 由前端在開始紀錄時產生；' +
        '同一個 id 重送時回傳已建立的那一筆（brokenRecords、badges 為空陣列），不建第二筆、不回 possible_duplicate（FR-REC-21）。' +
        '扣掉暫停後未滿 10 分鐘回傳 duration_too_short；超過 12 小時、暫停重疊或超出範圍、idle_auto 的 endedAt 晚於最後一點回傳 invalid_request。' +
        'id 屬於其他使用者時回傳 not_found。1 小時約 3,600 點、190 KB。',
      security: signedIn,
      middleware: [auth] as const,
      request: { body: jsonBody(createGpsActivityRequestSchema) },
      responses: {
        200: jsonResponse(createdActivityResponseSchema, '已建立並計算，或重送時已建立的那一筆'),
        ...errorResponses(
          'unauthorized',
          'invalid_request',
          'duration_too_short',
          'not_found',
          'profile_required',
        ),
      },
    }),
    async (c) => {
      const { userId } = c.get('session');
      return c.json(await uploadGpsActivity(deps.admin, userId, c.req.valid('json')), 200);
    },
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/activities/import-gpx',
      tags,
      summary: '匯入 GPX',
      description:
        '只接受 20 MB 以內的 GPX；時間與既有紀錄重疊時先回傳 possible_duplicate，確認後帶 confirmDuplicate=true 重送（FR-REC-02、03）。大檔約需 30 秒。',
      security: signedIn,
      middleware: [auth] as const,
      request: { body: multipartBody(importGpxRequestSchema) },
      responses: {
        200: jsonResponse(createdActivityResponseSchema, '已建立並計算'),
        ...errorResponses(
          'unauthorized',
          'invalid_request',
          'file_too_large',
          'invalid_file_type',
          'invalid_gpx',
          'duration_too_short',
          'possible_duplicate',
          'profile_required',
        ),
      },
    }),
    async (c) => {
      const length = Number(c.req.header('Content-Length') ?? 0);
      if (length > MAX_GPX_BYTES + MULTIPART_OVERHEAD_BYTES)
        throw new EndpointError('file_too_large');
      const form = c.req.valid('form') as Record<string, unknown>;
      const file = form.file;
      if (!(file instanceof Blob)) throw new EndpointError('invalid_request');
      const { userId } = c.get('session');
      const created = await importGpxActivity(deps.admin, userId, {
        file,
        type: activityTypeSchema.parse(form.type),
        confirmDuplicate: form.confirmDuplicate === 'true',
        title: form.title === undefined ? undefined : titleSchema.parse(form.title),
        mood: form.mood === undefined || form.mood === '' ? undefined : moodSchema.parse(form.mood),
        tagIds: parseTagIds(form.tagIds),
      });
      return c.json(created, 200);
    },
  );

  router.openapi(
    createRoute({
      method: 'patch',
      path: '/activities/{id}',
      tags,
      summary: '編修紀錄',
      description:
        '寫入編修紀錄並重算本筆與當日後續紀錄（FR-EDIT-01..06）。GPS／匯入紀錄不能改時間、距離、爬升。只改標題、心情、標籤時不重算，改類型或開始時間不改標題（FR-EDIT-11）。',
      security: signedIn,
      middleware: [auth] as const,
      request: { params: idParamSchema, body: jsonBody(updateActivityRequestSchema) },
      responses: {
        200: jsonResponse(changedActivityResponseSchema, '已更新'),
        ...errorResponses(
          'unauthorized',
          'invalid_request',
          'not_found',
          'field_read_only',
          'duration_too_short',
          'conflict',
        ),
      },
    }),
    async (c) => {
      const { userId } = c.get('session');
      const changed = await updateActivity(
        deps.admin,
        userId,
        c.req.valid('param').id,
        c.req.valid('json'),
      );
      return c.json(changed, 200);
    },
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/activities/{id}/{action}',
      tags,
      summary: '隱藏、取消隱藏、刪除、還原',
      description:
        'action 為 hide、unhide、delete、restore；都會重算當日後續紀錄（FR-EDIT-07、08、FR-EFF-04）。刪除滿 30 天不能還原。',
      security: signedIn,
      middleware: [auth] as const,
      request: {
        params: idParamSchema.extend({ action: activityStateActionSchema }),
        body: jsonBody(activityStateRequestSchema),
      },
      responses: {
        200: jsonResponse(changedActivityResponseSchema, '已更新'),
        ...errorResponses('unauthorized', 'invalid_request', 'not_found', 'conflict'),
      },
    }),
    async (c) => {
      const { userId } = c.get('session');
      const { id, action } = c.req.valid('param');
      const changed = await setActivityState(
        deps.admin,
        userId,
        id,
        action,
        c.req.valid('json').version,
      );
      return c.json(changed, 200);
    },
  );

  return router;
}

/** 以逗號分隔的標籤 id；有任何一個不是 UUID 時回傳 invalid_request（ZodError） */
function parseTagIds(value: unknown): string[] | undefined {
  if (value === undefined || value === '') return undefined;
  if (typeof value !== 'string') throw new EndpointError('invalid_request');
  return value.split(',').map((id) => uuidSchema.parse(id.trim()));
}

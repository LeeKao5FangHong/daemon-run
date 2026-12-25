// /api/v1/activities：紀錄的寫入與讀取。
import { createRoute } from '@hono/zod-openapi';

import { EndpointError } from '../../_shared/errors.ts';
import { MAX_GPX_BYTES } from '../../_shared/gpx.ts';
import {
  activityDetailResponseSchema,
  activityListQuerySchema,
  batchActivitiesRequestSchema,
  batchActivitiesResponseSchema,
  maxDistanceResponseSchema,
  parseMoodsParam,
  parseTypesParam,
  type ParsedActivityListQuery,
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
  getMaxDistance,
  listActivities,
  listDeletedActivities,
  type ListOptions,
} from '../services/activityReads.ts';
import {
  batchSetDeleted,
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
        '未刪除的紀錄，每頁預設 20 筆；預設不含已隱藏（FR-HIST-01..04）；用個人存取金鑰讀取時一律不含已隱藏，includeHidden 會被忽略。可同時使用關鍵字、類型、心情、標籤、距離、日期與排序，結果須符合全部條件（FR-HIST-03、06、08、12～16）。項目含標題與心情，不含標籤（FR-HIST-09）。',
      security: signedIn,
      middleware: [auth] as const,
      request: { query: activityListQuerySchema },
      responses: {
        200: jsonResponse(activityListResponseSchema, '紀錄列表'),
        ...errorResponses('unauthorized', 'invalid_request'),
      },
    }),
    async (c) => {
      const { db, viaAccessKey } = c.get('session');
      const options = toListOptions(c.req.valid('query'));
      // 個人存取金鑰一律不含已隱藏的紀錄；帶 includeHidden=true 不報錯，直接忽略（#247）
      if (viaAccessKey) options.includeHidden = false;
      return c.json(await listActivities(db, options), 200);
    },
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/activities/deleted',
      tags,
      summary: '最近刪除',
      description:
        '刪除未滿 30 天、還能還原的紀錄與剩餘天數；條件、排序與分頁同紀錄列表（FR-EDIT-08、FR-EDIT-13）。',
      security: signedIn,
      middleware: [auth] as const,
      request: { query: activityListQuerySchema },
      responses: {
        200: jsonResponse(deletedActivityListResponseSchema, '最近刪除的紀錄'),
        ...errorResponses('unauthorized', 'invalid_request'),
      },
    }),
    async (c) => {
      const options = toListOptions(c.req.valid('query'));
      return c.json(await listDeletedActivities(c.get('session').db, options), 200);
    },
  );

  router.openapi(
    createRoute({
      method: 'get',
      path: '/activities/max-distance',
      tags,
      summary: '最長距離',
      description:
        '未刪除（含已隱藏）紀錄中最長的距離（公尺），沒有時為 0；距離篩選的上限用（FR-HIST-14）。用個人存取金鑰讀取時不含已隱藏的紀錄。',
      security: signedIn,
      middleware: [auth] as const,
      responses: {
        200: jsonResponse(maxDistanceResponseSchema, '最長距離'),
        ...errorResponses('unauthorized'),
      },
    }),
    async (c) => {
      const { db, viaAccessKey } = c.get('session');
      // 個人存取金鑰不含已隱藏的紀錄，避免從最長距離推出隱藏紀錄的距離（#247）
      return c.json(await getMaxDistance(db, { excludeHidden: viaAccessKey }), 200);
    },
  );

  for (const action of ['delete', 'restore'] as const) {
    router.openapi(
      createRoute({
        method: 'post',
        path: `/activities/batch-${action}`,
        tags,
        summary: action === 'delete' ? '批次刪除' : '批次還原',
        description:
          action === 'delete'
            ? '移到「最近刪除」，不檢查版本號，整批在同一個交易完成；含不存在或不屬於自己的紀錄時整批不刪除並回傳 not_found，已刪除的略過（FR-EDIT-08、10）。'
            : '還原「最近刪除」的紀錄，不檢查版本號，整批在同一個交易完成；任一筆已滿 30 天、不存在或不屬於自己時整批不還原並回傳 not_found，未刪除的略過（FR-EDIT-08、10）。',
        security: signedIn,
        middleware: [auth] as const,
        request: { body: jsonBody(batchActivitiesRequestSchema) },
        responses: {
          200: jsonResponse(batchActivitiesResponseSchema, '已處理'),
          ...errorResponses('unauthorized', 'invalid_request', 'not_found', 'conflict'),
        },
      }),
      async (c) => {
        const { userId } = c.get('session');
        const result = await batchSetDeleted(deps.admin, userId, c.req.valid('json').ids, action);
        return c.json(result, 200);
      },
    );
  }

  router.openapi(
    createRoute({
      method: 'get',
      path: '/activities/{id}',
      tags,
      summary: '紀錄詳情',
      description:
        '紀錄（含標題、心情、標籤）、熱量明細、區段與編修紀錄（FR-DTL-01..04、FR-HIST-09）。他人或已刪除的紀錄回傳 not_found；用個人存取金鑰讀取時，已隱藏的紀錄也回傳 not_found。',
      security: signedIn,
      middleware: [auth] as const,
      request: { params: idParamSchema },
      responses: {
        200: jsonResponse(activityDetailResponseSchema, '紀錄詳情'),
        ...errorResponses('unauthorized', 'not_found', 'invalid_request'),
      },
    }),
    async (c) => {
      const { db, viaAccessKey } = c.get('session');
      // 個人存取金鑰讀不到已隱藏的紀錄，視同不存在（#247）
      return c.json(
        await getActivityDetail(db, c.req.valid('param').id, { excludeHidden: viaAccessKey }),
        200,
      );
    },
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

/** 列表與「最近刪除」的查詢參數轉成查詢條件；格式錯誤時回傳 invalid_request（ZodError） */
function toListOptions(parsed: ParsedActivityListQuery): ListOptions {
  return {
    keyword: parsed.keyword,
    types: parseTypesParam(parsed.types, parsed.type),
    moods: parseMoodsParam(parsed.moods),
    tagIds: parseTagIds(parsed.tagIds),
    includeHidden: parsed.includeHidden === 'true',
    minDistanceM: parsed.minDistanceM,
    maxDistanceM: parsed.maxDistanceM,
    fromDate: parsed.fromDate,
    toDate: parsed.toDate,
    sort: parsed.sort,
    cursor: parsed.cursor,
    limit: parsed.limit,
  };
}

/** 以逗號分隔的標籤 id；有任何一個不是 UUID 時回傳 invalid_request（ZodError） */
function parseTagIds(value: unknown): string[] | undefined {
  if (value === undefined || value === '') return undefined;
  if (typeof value !== 'string') throw new EndpointError('invalid_request');
  return value.split(',').map((id) => uuidSchema.parse(id.trim()));
}

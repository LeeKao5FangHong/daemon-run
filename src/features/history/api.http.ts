// ActivityApi 的 /api/v1 實作（react-patterns.md「API 與資料取得」）。回應用 src/types/api/ 的 schema 驗證，
// 再轉成畫面使用的前端型別；錯誤一律由 apiClient 轉成 ApiError 往上丟。
import { apiClient } from '@/lib/apiClient';
import { ApiError } from '@/lib/apiError';
import { toParts } from '@/lib/taipeiTime';
import {
  activityDetailResponseSchema,
  activityListResponseSchema,
  batchActivitiesResponseSchema,
  changedActivityResponseSchema,
  createdActivityResponseSchema,
  deletedActivityListResponseSchema,
  maxDistanceResponseSchema,
  tagListResponseSchema,
  tagSchema,
  type ActivityDetailResponse,
  type ActivityListQuery,
  type ActivitySummary as ApiActivitySummary,
  type CreateManualActivityRequest,
  type DeletedActivity,
  type UpdateActivityRequest,
} from '@/types/api/activities';

import type { ActivityApi } from './api';
import type { ActivityDetail, ActivitySummary, GetActivitiesParams, NewActivity } from './types';

/** API 的紀錄摘要轉成列表項目；結束時間缺少時用開始時間加時長補上 */
export function toActivitySummary(item: ApiActivitySummary): ActivitySummary {
  return {
    id: item.id,
    type: item.type,
    startedAt: item.startedAt,
    endedAt: item.endedAt ?? item.startedAt + item.elapsedSec * 1000,
    movingSec: item.movingSec,
    localDate: item.localDate,
    distanceM: item.distanceM,
    avgSpeedMps: item.avgSpeedMps,
    kcal: item.kcal,
    isHidden: item.hidden,
    title: item.title,
    mood: item.mood,
  };
}

function toDeletedSummary(item: DeletedActivity): ActivitySummary {
  return { ...toActivitySummary(item), remainingDays: item.remainingDays };
}

/**
 * API 的紀錄詳情轉成詳情頁使用的欄位。已計算的紀錄一定有快照，沒有時視為錯誤（NFR-COM-08）。
 * 路線地圖屬於「後續」（FR-DTL-06），API 也沒有軌跡點，route 一律為 null。
 */
export function toActivityDetail({
  activity,
  snapshot,
  segments,
  edits,
}: ActivityDetailResponse): ActivityDetail {
  if (snapshot === null) throw new ApiError(200, 'unknown');
  return {
    ...toActivitySummary(activity),
    version: activity.version,
    edits,
    tagNames: activity.tags.map((tag) => tag.name),
    route: null,
    note: activity.note,
    source: activity.source,
    movingSec: activity.movingSec,
    ascentM: activity.ascentM,
    weightKg: snapshot.weightKgUsed,
    // 各速度區間的熱量明細（#29），欄位與前端相同
    kcalBreakdown: snapshot.kcalBreakdown,
    segments: segments.map(({ idx, startT, endT, status }) => ({
      idx,
      startAt: startT,
      endAt: endT,
      status,
    })),
  };
}

/** 標籤名稱轉成 id：同名標籤由 API 回傳既有的那一個，所以不會重複（FR-REC-15） */
export async function resolveTagIds(names: string[]): Promise<string[]> {
  const tags = await Promise.all(
    names.map((name) => apiClient.post('/tags', { body: { name }, schema: tagSchema })),
  );
  return tags.map((tag) => tag.id);
}

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

/** 台灣時間當天 00:00 的時間戳轉成 YYYY-MM-DD（列表的日期區間以台灣時間計算） */
function toDateParam(day: number | null): string | undefined {
  if (day === null) return undefined;
  const { year, month, day: date } = toParts(day);
  return `${year}-${pad2(month)}-${pad2(date)}`;
}

function listParam(values: readonly string[]): string | undefined {
  return values.length > 0 ? values.join(',') : undefined;
}

/** 列表與「最近刪除」共用的條件、排序與游標（FR-HIST-03、04、06、08、12～16、FR-EDIT-13） */
export function toListQuery({
  keyword,
  types,
  moods,
  includeHidden,
  tagIds,
  minDistanceM,
  maxDistanceM,
  fromDay,
  toDay,
  sort,
  cursor,
}: GetActivitiesParams) {
  const trimmed = keyword.trim();
  return {
    keyword: trimmed === '' ? undefined : trimmed,
    types: listParam(types),
    moods: listParam(moods),
    includeHidden: includeHidden ? 'true' : undefined,
    tagIds: listParam(tagIds),
    minDistanceM: minDistanceM ?? undefined,
    maxDistanceM: maxDistanceM ?? undefined,
    fromDate: toDateParam(fromDay),
    toDate: toDateParam(toDay),
    sort: sort === 'default' ? undefined : sort,
    cursor: cursor ?? undefined,
  } satisfies { [K in keyof ActivityListQuery]?: unknown };
}

// 沒有任何標籤符合時用的標籤 id：不會有紀錄掛在上面，結果為空
const NO_TAG_ID = '00000000-0000-4000-8000-000000000000';

/**
 * 搜尋開頭是「#標籤」時（可接多個，後面還可以接一般關鍵字，例如「#跑步 #河濱 公園」），
 * 在這裡把標籤換成標籤 id（符合任一個）再查，關鍵字照舊。
 * 不交給後端認字：還沒更新的後端會把整串當成一個標籤名稱，查不到任何紀錄。
 */
async function withMultiTagSearch(params: GetActivitiesParams): Promise<GetActivitiesParams> {
  const words = params.keyword.trim().split(/\s+/);
  const tagWords: string[] = [];
  while (words.length > 0 && words[0]!.length > 1 && words[0]!.startsWith('#')) {
    tagWords.push(words.shift()!);
  }
  // 沒有標籤，或只有單一標籤（交給後端照舊處理）
  if (tagWords.length === 0 || (tagWords.length === 1 && words.length === 0)) return params;
  const names = new Set(tagWords.map((word) => word.slice(1).toLowerCase()));
  const { items } = await apiClient.get('/tags', { schema: tagListResponseSchema });
  const ids = items.filter((tag) => names.has(tag.name.toLowerCase())).map((tag) => tag.id);
  return { ...params, keyword: words.join(' '), tagIds: ids.length > 0 ? ids : [NO_TAG_ID] };
}

function elapsedSecOf({ startedAt, endedAt }: NewActivity) {
  return Math.round((endedAt - startedAt) / 1000);
}

function activityPath(id: string, action?: string) {
  const path = `/activities/${encodeURIComponent(id)}`;
  return action ? `${path}/${action}` : path;
}

// 大檔約需 30 秒，apiClient 沒有設逾時，所以不會比後端的 60 秒短（#32）
async function importGpx(input: NewActivity, file: File) {
  const form = new FormData();
  form.set('file', file);
  form.set('type', input.type);
  form.set('title', input.title);
  if (input.confirmDuplicate) form.set('confirmDuplicate', 'true');
  if (input.mood) form.set('mood', input.mood);
  const tagIds = await resolveTagIds(input.tagNames);
  if (tagIds.length > 0) form.set('tagIds', tagIds.join(','));
  const { activityId, kcal, brokenRecords, previousRecords, badges, coins } = await apiClient.post(
    '/activities/import-gpx',
    { body: form, schema: createdActivityResponseSchema },
  );
  return { activityId, kcal, brokenRecords, previousRecords, badges, coins };
}

export const httpActivityApi: ActivityApi = {
  async getActivities(input) {
    const params = await withMultiTagSearch(input);
    const query = toListQuery(params);
    if (params.deleted) {
      const page = await apiClient.get('/activities/deleted', {
        query,
        schema: deletedActivityListResponseSchema,
      });
      return { items: page.items.map(toDeletedSummary), nextCursor: page.nextCursor };
    }
    const page = await apiClient.get('/activities', { query, schema: activityListResponseSchema });
    return { items: page.items.map(toActivitySummary), nextCursor: page.nextCursor };
  },

  async getActivity(id) {
    const detail = await apiClient.get(activityPath(id), { schema: activityDetailResponseSchema });
    return toActivityDetail(detail);
  },

  async getTags() {
    const { items } = await apiClient.get('/tags', { schema: tagListResponseSchema });
    return items;
  },

  async createTag(name) {
    return apiClient.post('/tags', { body: { name }, schema: tagSchema });
  },

  // 手動輸入與 GPX 匯入；FIT、Apple Health 屬後續
  async createActivity(input) {
    if (input.source === 'gpx' && input.file) return importGpx(input, input.file);
    if (input.source !== 'manual') throw new Error(`不支援以 ${input.source} 建立紀錄`);
    const body: CreateManualActivityRequest = {
      type: input.type,
      startedAt: input.startedAt,
      elapsedSec: elapsedSecOf(input),
      distanceM: input.distanceM,
      ascentM: input.ascentM,
      note: input.note,
      title: input.title,
      mood: input.mood,
      tagIds: await resolveTagIds(input.tagNames),
    };
    const { activityId, kcal, brokenRecords, previousRecords, badges, coins } =
      await apiClient.post('/activities/manual', { body, schema: createdActivityResponseSchema });
    return { activityId, kcal, brokenRecords, previousRecords, badges, coins };
  },

  // GPS 與匯入紀錄的時間、時長、距離、爬升由軌跡計算，送出會被拒絕（FR-EDIT-02），所以只有手動紀錄送
  async updateActivity(id, input, version) {
    const changes: UpdateActivityRequest['changes'] = {
      type: input.type,
      note: input.note,
      title: input.title,
      mood: input.mood,
      tagIds: await resolveTagIds(input.tagNames),
    };
    if (input.source === 'manual') {
      changes.startedAt = input.startedAt;
      changes.elapsedSec = elapsedSecOf(input);
      changes.distanceM = input.distanceM;
      if (input.ascentM !== undefined) changes.ascentM = input.ascentM;
    }
    await apiClient.patch(activityPath(id), {
      body: { version, changes },
      schema: changedActivityResponseSchema,
    });
  },

  async setHidden(id, isHidden, version) {
    await apiClient.post(activityPath(id, isHidden ? 'hide' : 'unhide'), {
      body: { version },
      schema: changedActivityResponseSchema,
    });
  },

  async deleteTag(id) {
    await apiClient.delete(`/tags/${encodeURIComponent(id)}`);
  },

  // 批次刪除與還原不帶版本號；任一筆不存在、不屬於自己或已滿 30 天時整批不處理並丟出 404（FR-EDIT-08、10）
  async deleteActivities(ids) {
    await apiClient.post('/activities/batch-delete', {
      body: { ids },
      schema: batchActivitiesResponseSchema,
    });
  },
  async restoreActivities(ids) {
    await apiClient.post('/activities/batch-restore', {
      body: { ids },
      schema: batchActivitiesResponseSchema,
    });
  },

  async getMaxDistanceM() {
    const { maxDistanceM } = await apiClient.get('/activities/max-distance', {
      schema: maxDistanceResponseSchema,
    });
    return maxDistanceM;
  },
};

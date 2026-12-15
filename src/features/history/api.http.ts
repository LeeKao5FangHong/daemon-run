// ActivityApi 的 /api/v1 實作（react-patterns.md「API 與資料取得」）。回應用 src/types/api/ 的 schema 驗證，
// 再轉成畫面使用的前端型別；錯誤一律由 apiClient 轉成 ApiError 往上丟。
import { apiClient } from '@/lib/apiClient';
import { ApiError } from '@/lib/apiError';
import {
  activityDetailResponseSchema,
  activityListResponseSchema,
  changedActivityResponseSchema,
  createdActivityResponseSchema,
  deletedActivityListResponseSchema,
  tagListResponseSchema,
  tagSchema,
  type ActivityDetailResponse,
  type ActivitySummary as ApiActivitySummary,
  type CreateManualActivityRequest,
  type DeletedActivity,
  type UpdateActivityRequest,
} from '@/types/api/activities';

import type { ActivityApi } from './api';
import type { ActivityDetail, ActivitySummary, NewActivity } from './types';

/** API 的紀錄摘要轉成列表項目；結束時間缺少時用開始時間加時長補上 */
export function toActivitySummary(item: ApiActivitySummary): ActivitySummary {
  return {
    id: item.id,
    type: item.type,
    startedAt: item.startedAt,
    endedAt: item.endedAt ?? item.startedAt + item.elapsedSec * 1000,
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
async function resolveTagIds(names: string[]): Promise<string[]> {
  const tags = await Promise.all(
    names.map((name) => apiClient.post('/tags', { body: { name }, schema: tagSchema })),
  );
  return tags.map((tag) => tag.id);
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
  const { activityId, kcal, brokenRecords, badges } = await apiClient.post(
    '/activities/import-gpx',
    { body: form, schema: createdActivityResponseSchema },
  );
  return { activityId, kcal, brokenRecords, badges };
}

export const httpActivityApi: ActivityApi = {
  // 等 #79：keyword、多選類型、心情、距離、日期區間、排序與「最近刪除」的條件與分頁還沒有端點參數，
  // 目前只送 API 已支援的類型（單選時）、顯示已隱藏、標籤與游標
  async getActivities({ deleted = false, types, includeHidden, tagIds, cursor }) {
    if (deleted) {
      const { items } = await apiClient.get('/activities/deleted', {
        schema: deletedActivityListResponseSchema,
      });
      return { items: items.map(toDeletedSummary), nextCursor: null };
    }
    const page = await apiClient.get('/activities', {
      query: {
        type: types.length === 1 ? types[0] : undefined,
        includeHidden: includeHidden ? 'true' : undefined,
        tagIds: tagIds.length > 0 ? tagIds.join(',') : undefined,
        cursor: cursor ?? undefined,
      },
      schema: activityListResponseSchema,
    });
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
    const { activityId, kcal, brokenRecords, badges } = await apiClient.post('/activities/manual', {
      body,
      schema: createdActivityResponseSchema,
    });
    return { activityId, kcal, brokenRecords, badges };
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

  // 等 #79：批次刪除、批次還原與最長距離的端點
  async deleteActivities() {
    throw new Error('等 #79：批次刪除端點');
  },
  async restoreActivities() {
    throw new Error('等 #79：批次還原端點');
  },
  async getMaxDistanceM() {
    throw new Error('等 #79：最長距離端點');
  },
};

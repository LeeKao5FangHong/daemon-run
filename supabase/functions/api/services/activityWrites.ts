// 紀錄的寫入：新增手動紀錄、匯入 GPX、編修、隱藏／取消隱藏／刪除／還原、批次刪除與還原。
// 2026-12-05 從原本 5 支 Edge Function 的 handler.ts 搬來，行為與錯誤代碼不變；請求已由路由的 schema 驗證。
import type { SupabaseClient } from '@supabase/supabase-js';

import {
  assertOwnTags,
  getActivities,
  getActivity,
  getComputeContext,
  getProfile,
  saveActivityBatch,
  trackLoader,
  type ActivityWrite,
  type FieldChange,
  type SavePayload,
} from '../../_shared/activityStore.ts';
import {
  isCounted,
  saveActivityChange,
  toDayActivity,
  type ChangedActivity,
} from '../../_shared/changeActivity.ts';
import { saveNewActivity, type CreatedActivity } from '../../_shared/createActivity.ts';
import { EndpointError } from '../../_shared/errors.ts';
import { roundGpsTrack, summarizeGpsTrack, validateGpsUpload } from '../../_shared/gpsUpload.ts';
import { MAX_GPX_BYTES, parseGpx, summarizeTrack } from '../../_shared/gpx.ts';
import { recomputeBatch, type ActivityChange } from '../../_shared/recompute.ts';
import { localDateOf } from '../../_shared/time.ts';
import {
  defaultActivityTitle,
  MIN_DURATION_SEC,
  type ActivityStateAction,
  type BatchActivitiesResponse,
  type CreateGpsActivityRequest,
  type CreateManualActivityRequest,
  type UpdateActivityRequest,
} from '../../../../src/types/api/activities.ts';
import { noCoinReward } from '../../../../src/types/api/character.ts';
import type { ActivityType, Mood } from '../../../../src/types/enums.ts';

/** FR-EDIT-08：刪除後 30 天內可還原 */
export const RESTORE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

/** FR-EDIT-02：GPS／匯入紀錄由軌跡計算的欄位 */
const TRACK_FIELDS = ['startedAt', 'elapsedSec', 'distanceM', 'ascentM'] as const;
/** 會重算熱量與努力值的欄位（record-edit.md「可編輯的欄位」） */
const RECOMPUTE_FIELDS = ['type', 'startedAt', 'elapsedSec', 'distanceM', 'ascentM'] as const;

/** 新增手動紀錄（FR-REC-01、FR-REC-04、FR-REC-13..15）。沒帶標題時存預設標題 */
export async function createManualActivity(
  admin: SupabaseClient,
  userId: string,
  input: CreateManualActivityRequest,
): Promise<CreatedActivity> {
  if (input.elapsedSec < MIN_DURATION_SEC) throw new EndpointError('duration_too_short');

  const profile = await getProfile(admin, userId);
  if (input.tagIds) await assertOwnTags(admin, userId, input.tagIds);
  const endedAt = input.startedAt + input.elapsedSec * 1000;
  return saveNewActivity(
    admin,
    userId,
    {
      id: crypto.randomUUID(),
      expectedVersion: null,
      type: input.type,
      source: 'manual',
      startedAt: input.startedAt,
      endedAt,
      rawStartedAt: input.startedAt,
      rawEndedAt: endedAt,
      timezone: profile.timezone,
      localDate: localDateOf(input.startedAt, profile.timezone),
      elapsedSec: input.elapsedSec,
      // 手動輸入沒有暫停資訊，移動時間等於時長
      movingSec: input.elapsedSec,
      distanceM: input.distanceM ?? null,
      ascentM: input.ascentM ?? null,
      descentM: null,
      avgSpeedMps:
        input.distanceM === null || input.distanceM === undefined
          ? null
          : Math.round((input.distanceM / input.elapsedSec) * 1000) / 1000,
      maxSpeedMps: null,
      hasTrack: false,
      endReason: null,
      pauses: [],
      note: input.note ?? null,
      title: input.title ?? defaultActivityTitle(input.type, input.startedAt, profile.timezone),
      mood: input.mood ?? null,
      tagIds: input.tagIds ? [...new Set(input.tagIds)] : undefined,
      hidden: false,
      deletedAt: null,
      editedAt: null,
    },
    null,
  );
}

export interface ImportGpxInput {
  file: Blob;
  type: ActivityType;
  confirmDuplicate: boolean;
  title?: string;
  mood?: Mood;
  tagIds?: string[];
}

/** 匯入 GPX（FR-REC-02、FR-REC-03、FR-REC-04、FR-REC-13..15、NFR-REC-03）。沒帶標題時存預設標題 */
export async function importGpxActivity(
  admin: SupabaseClient,
  userId: string,
  { file, type, confirmDuplicate, title, mood, tagIds }: ImportGpxInput,
): Promise<CreatedActivity> {
  if (file.size > MAX_GPX_BYTES) throw new EndpointError('file_too_large');
  const name = file instanceof File ? file.name : '';
  if (name !== '' && !/\.gpx$/i.test(name)) throw new EndpointError('invalid_file_type');

  const track = parseGpx(await file.text());
  const profile = await getProfile(admin, userId);
  if (tagIds) await assertOwnTags(admin, userId, tagIds);
  const localDate = localDateOf(track.t[0], profile.timezone);
  const { paramSet } = await getComputeContext(admin, userId, localDate);
  const summary = summarizeTrack(
    track,
    paramSet.params.idleSpeedKmh,
    paramSet.params.gpxAscentStepM ?? 0,
  );
  if (summary.elapsedSec < paramSet.params.minDurationSec) {
    throw new EndpointError('duration_too_short');
  }

  // FR-REC-03：與既有、未刪除的紀錄時間重疊時，先提示可能重複
  if (!confirmDuplicate) {
    const { count, error } = await admin
      .from('activities')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .is('deleted_at', null)
      .lt('started_at', new Date(summary.endedAt).toISOString())
      .gt('ended_at', new Date(summary.startedAt).toISOString());
    if (error) throw error;
    if ((count ?? 0) > 0) throw new EndpointError('possible_duplicate');
  }

  return saveNewActivity(
    admin,
    userId,
    {
      id: crypto.randomUUID(),
      expectedVersion: null,
      type,
      source: 'gpx',
      ...summary,
      rawStartedAt: summary.startedAt,
      rawEndedAt: summary.endedAt,
      timezone: profile.timezone,
      localDate,
      hasTrack: true,
      endReason: null,
      pauses: [],
      note: null,
      title: title ?? defaultActivityTitle(type, summary.startedAt, profile.timezone),
      mood: mood ?? null,
      tagIds: tagIds ? [...new Set(tagIds)] : undefined,
      hidden: false,
      deletedAt: null,
      editedAt: null,
    },
    track,
  );
}

/**
 * 上傳一筆已結束的 GPS 即時紀錄（FR-REC-16..19、21、22，NFR-REC-06）。id 由前端產生：
 * 本人已上傳過同一個 id 時回傳那一筆，不建第二筆、不檢查時間重疊（不回 possible_duplicate）；
 * id 屬於其他使用者時回傳 not_found（NFR-COM-02）。沒帶標題時存預設標題。
 */
export async function uploadGpsActivity(
  admin: SupabaseClient,
  userId: string,
  input: CreateGpsActivityRequest,
): Promise<CreatedActivity> {
  const existing = await findUploadedGpsActivity(admin, userId, input.id);
  if (existing) return existing;

  const profile = await getProfile(admin, userId);
  if (input.tagIds) await assertOwnTags(admin, userId, input.tagIds);
  const localDate = localDateOf(input.startedAt, profile.timezone);
  const { paramSet } = await getComputeContext(admin, userId, localDate);
  const upload = {
    type: input.type,
    startedAt: input.startedAt,
    endedAt: input.endedAt,
    endReason: input.endReason,
    pauses: input.pauses.toSorted((a, b) => a.from - b.from),
    // 前端已依 NFR-REC-06 四捨五入；後端再做一次，儲存與計算不依賴前端版本
    track: roundGpsTrack(input.track),
  };
  validateGpsUpload(upload, paramSet.params);
  const summary = summarizeGpsTrack(upload, paramSet.params);

  try {
    return await saveNewActivity(
      admin,
      userId,
      {
        id: input.id,
        expectedVersion: null,
        type: input.type,
        source: 'web_gps',
        startedAt: input.startedAt,
        endedAt: input.endedAt,
        rawStartedAt: input.startedAt,
        rawEndedAt: input.endedAt,
        timezone: profile.timezone,
        localDate,
        ...summary,
        hasTrack: true,
        endReason: input.endReason,
        pauses: upload.pauses,
        note: input.note ?? null,
        title: input.title ?? defaultActivityTitle(input.type, input.startedAt, profile.timezone),
        mood: input.mood ?? null,
        tagIds: input.tagIds ? [...new Set(input.tagIds)] : undefined,
        hidden: false,
        deletedAt: null,
        editedAt: null,
      },
      upload.track,
    );
  } catch (error) {
    // 同一個 id 的另一個請求先寫入（主鍵重複）：回傳那一筆
    if ((error as { code?: unknown } | null)?.code === '23505') {
      const created = await findUploadedGpsActivity(admin, userId, input.id);
      if (created) return created;
    }
    throw error;
  }
}

/**
 * 已上傳過的 GPS 紀錄（FR-REC-21）。沒有這個 id 時回傳 null；屬於其他使用者、不是 GPS 紀錄或已刪除時
 * 回傳 not_found。重送時無法再判斷打破了哪些個人紀錄，brokenRecords 與 badges 為空陣列，coins 沒有項目
 * （荷包蛋在第一次上傳時已發放）。
 */
async function findUploadedGpsActivity(
  admin: SupabaseClient,
  userId: string,
  activityId: string,
): Promise<CreatedActivity | null> {
  const { data, error } = await admin
    .from('activities')
    .select('user_id, source, deleted_at, version, kcal')
    .eq('id', activityId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  if (data.user_id !== userId || data.source !== 'web_gps' || data.deleted_at !== null) {
    throw new EndpointError('not_found');
  }
  return {
    activityId,
    version: data.version,
    kcal: Number(data.kcal),
    brokenRecords: [],
    previousRecords: {},
    badges: [],
    coins: noCoinReward,
  };
}

/**
 * 編修紀錄（FR-EDIT-01～06、FR-EDIT-11、NFR-EDIT-02）。標題、心情、標籤不重算、只留編修紀錄；
 * 改類型或開始時間不會改標題（design.md「修改標題、心情、標籤不重算但留編修紀錄」）。
 */
export async function updateActivity(
  admin: SupabaseClient,
  userId: string,
  activityId: string,
  { version, changes }: UpdateActivityRequest,
): Promise<ChangedActivity> {
  const current = await getActivity(admin, userId, activityId);
  if (current.deletedAt !== null) throw new EndpointError('not_found');
  if (current.source !== 'manual' && TRACK_FIELDS.some((field) => field in changes)) {
    throw new EndpointError('field_read_only');
  }
  if (current.expectedVersion !== version) throw new EndpointError('conflict');
  if (changes.tagIds) await assertOwnTags(admin, userId, changes.tagIds);

  const startedAt = changes.startedAt ?? current.startedAt;
  const elapsedSec = changes.elapsedSec ?? current.elapsedSec;
  if (elapsedSec < MIN_DURATION_SEC) throw new EndpointError('duration_too_short');

  const next: ActivityWrite = {
    ...current,
    type: changes.type ?? current.type,
    note: changes.note === undefined ? current.note : changes.note,
    title: changes.title ?? current.title,
    mood: changes.mood === undefined ? current.mood : changes.mood,
  };
  if (current.source === 'manual') {
    next.startedAt = startedAt;
    next.endedAt = startedAt + elapsedSec * 1000;
    next.elapsedSec = elapsedSec;
    next.movingSec = elapsedSec;
    next.localDate = localDateOf(startedAt, current.timezone);
    next.distanceM = changes.distanceM === undefined ? current.distanceM : changes.distanceM;
    next.ascentM = changes.ascentM === undefined ? current.ascentM : changes.ascentM;
    next.avgSpeedMps =
      next.distanceM === null ? null : Math.round((next.distanceM / elapsedSec) * 1000) / 1000;
  }

  const fieldChanges: FieldChange[] = Object.keys(changes)
    .filter((key): key is Exclude<keyof typeof changes, 'tagIds'> => key !== 'tagIds')
    .filter((field) => next[field] !== current[field])
    .map((field) => ({ field, before: current[field], after: next[field] }));

  // 標籤的編修紀錄存名稱陣列（依名稱排序），之後刪除標籤也看得出當時的內容
  if (changes.tagIds) {
    const tagIds = [...new Set(changes.tagIds)];
    const currentIds = current.tags.map((tag) => tag.id);
    const changed =
      tagIds.length !== currentIds.length || tagIds.some((id) => !currentIds.includes(id));
    if (changed) {
      next.tagIds = tagIds;
      fieldChanges.push({
        field: 'tags',
        before: current.tags.map((tag) => tag.name),
        after: await tagNames(admin, userId, tagIds),
      });
    }
  }
  if (fieldChanges.length === 0) {
    return { activityId, version: current.expectedVersion, kcal: null, badges: [] };
  }
  next.editedAt = Date.now();

  return saveActivityChange(admin, userId, current, next, {
    recompute: fieldChanges.some(({ field }) =>
      (RECOMPUTE_FIELDS as readonly string[]).includes(field),
    ),
    reason: 'edit',
    changes: fieldChanges,
  });
}

async function tagNames(admin: SupabaseClient, userId: string, tagIds: string[]) {
  if (tagIds.length === 0) return [];
  const { data, error } = await admin
    .from('tags')
    .select('name')
    .eq('user_id', userId)
    .in('id', tagIds);
  if (error) throw error;
  return data.map((row) => row.name as string).toSorted((a, b) => a.localeCompare(b));
}

/**
 * 隱藏、取消隱藏、刪除、還原（FR-EDIT-07、FR-EDIT-08、FR-EFF-04）。四種操作都會重算當日後續紀錄並更新每日彙總
 * （design.md「編修、隱藏、取消隱藏、刪除、還原都重算當日後續紀錄」）。
 */
export async function setActivityState(
  admin: SupabaseClient,
  userId: string,
  activityId: string,
  action: ActivityStateAction,
  version: number,
): Promise<ChangedActivity> {
  const current = await getActivity(admin, userId, activityId);
  const now = Date.now();

  if (action === 'restore') {
    // 不在最近刪除，或刪除已滿 30 天
    if (current.deletedAt === null || now - current.deletedAt >= RESTORE_WINDOW_MS) {
      throw new EndpointError('not_found');
    }
  } else if (current.deletedAt !== null) {
    throw new EndpointError('not_found');
  }
  if (current.expectedVersion !== version) throw new EndpointError('conflict');

  const next: ActivityWrite = { ...current };
  if (action === 'hide' || action === 'unhide') next.hidden = action === 'hide';
  if (action === 'delete') next.deletedAt = now;
  if (action === 'restore') next.deletedAt = null;

  const field = action === 'hide' || action === 'unhide' ? 'hidden' : 'deletedAt';
  if (next[field] === current[field]) {
    return { activityId, version: current.expectedVersion, kcal: null, badges: [] };
  }

  return saveActivityChange(admin, userId, current, next, {
    recompute: false,
    // 重新計入當日時產生新快照
    reason: 'recompute',
    changes: [{ field, before: current[field], after: next[field] }],
  });
}

export type BatchAction = 'delete' | 'restore';

/**
 * 批次刪除與還原（FR-EDIT-08、FR-EDIT-10、NFR-EDIT-02）：不檢查版本號，整批在同一個交易寫入
 * （design.md「批次寫入用 save_activity_batch 在單一交易中依序呼叫 save_activity_results」）。
 * 任一 id 不存在或不屬於本人（還原時另含已刪除滿 30 天）→ not_found，全部不變；
 * 刪除時略過已刪除的、還原時略過未刪除的（design.md「批次的版本號與錯誤處理」）。
 */
export async function batchSetDeleted(
  admin: SupabaseClient,
  userId: string,
  ids: string[],
  action: BatchAction,
): Promise<BatchActivitiesResponse> {
  // 請求可帶大寫 UUID，資料庫回傳小寫；統一成小寫才對得上，也能去掉大小寫不同的重複 id
  const uniqueIds = [...new Set(ids.map((id) => id.toLowerCase()))];
  const stored = await getActivities(admin, userId, uniqueIds);
  if (stored.size !== uniqueIds.length) throw new EndpointError('not_found');
  const now = Date.now();
  const currents = uniqueIds.map((id) => stored.get(id)!);
  if (
    action === 'restore' &&
    currents.some(({ deletedAt }) => deletedAt !== null && now - deletedAt >= RESTORE_WINDOW_MS)
  ) {
    throw new EndpointError('not_found');
  }

  const targets = currents
    .filter(({ deletedAt }) => (action === 'delete' ? deletedAt === null : deletedAt !== null))
    .map((current) => ({
      current,
      next: { ...current, deletedAt: action === 'delete' ? now : null } as ActivityWrite,
    }));
  if (targets.length === 0) return { activityIds: [] };

  // 隱藏中的紀錄刪除或還原都不影響當日累計，不需要重算
  const changes: ActivityChange[] = targets
    .filter(({ current, next }) => isCounted(current) !== isCounted(next))
    .map(({ current, next }) => ({
      activityId: current.id,
      before: isCounted(current)
        ? { localDate: current.localDate, startedAt: current.startedAt }
        : null,
      after: isCounted(next) ? toDayActivity(current, next) : null,
      reason: 'recompute',
    }));
  const { results, refreshDates } =
    changes.length > 0
      ? await recomputeBatch({
          changes,
          loadContext: (localDate) => getComputeContext(admin, userId, localDate),
          loadTrack: trackLoader(admin, userId),
        })
      : { results: [], refreshDates: [] };

  const targetIds = new Set(targets.map(({ current }) => current.id));
  const payloads: SavePayload[] = targets.map(({ current, next }) => ({
    userId,
    activity: { ...next, expectedVersion: current.expectedVersion },
    // 還原的紀錄自己的重算結果和它放在一起，編修紀錄才會連到新快照
    results: results.filter((result) => result.activityId === current.id),
    edit: {
      activityId: current.id,
      changes: [{ field: 'deletedAt', before: current.deletedAt, after: next.deletedAt }],
    },
  }));
  payloads.push({
    userId,
    results: results.filter((result) => !targetIds.has(result.activityId)),
    refreshDates,
  });

  await saveActivityBatch(admin, payloads);
  return { activityIds: targets.map(({ current }) => current.id) };
}

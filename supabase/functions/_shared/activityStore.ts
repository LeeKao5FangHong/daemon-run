// get_compute_context 與 save_activity_results 的型別與呼叫。只用 service role 的 client 呼叫。
import type { SupabaseClient } from '@supabase/supabase-js';

import type {
  ActivitySource,
  ActivityType,
  EndReason,
  Mood,
  SnapshotReason,
} from '../../../src/types/enums.ts';
import type { ComputationResult, ParamSet, Params, Pause, TrackPoints } from './compute.ts';
import { EndpointError } from './errors.ts';

/** get_compute_context 回傳的一筆當日計入的紀錄；時間為 epoch 毫秒 */
export interface DayActivity {
  id: string;
  version: number;
  type: ActivityType;
  source: ActivitySource;
  localDate: string;
  startedAt: number;
  endedAt: number;
  elapsedSec: number;
  movingSec: number;
  distanceM: number | null;
  ascentM: number | null;
  hasTrack: boolean;
  /** 暫停時段（FR-REC-17）；沒有暫停為空陣列 */
  pauses: Pause[];
  /** 目前快照使用的體重；還沒有快照時為 null */
  weightKgUsed: number | null;
  /** 目前快照的參數版本；還沒有快照時為 null（FR-KCAL-06） */
  paramsVersion: string | null;
  /** 目前快照的 effortFinal；還沒有快照時為 0 */
  effortFinal: number;
}

export interface ComputeContext {
  /** 最新的參數版本，新紀錄用這個值 */
  paramSet: ParamSet;
  /** 最新版本加上當日紀錄快照引用的版本：版本 → 參數 */
  paramSets: Record<string, Params>;
  /** 個人資料目前的體重，新紀錄用這個值 */
  weightKg: number;
  timezone: string;
  /** 當日未隱藏、未刪除的紀錄，依開始時間排序 */
  activities: DayActivity[];
}

export async function getComputeContext(
  admin: SupabaseClient,
  userId: string,
  localDate: string,
): Promise<ComputeContext> {
  const { data, error } = await admin.rpc('get_compute_context', {
    p_user_id: userId,
    p_local_date: localDate,
  });
  if (error) throw error;
  const context = data as ComputeContext | null;
  if (!context?.paramSet || context.weightKg === null) throw new EndpointError('profile_required');
  return {
    ...context,
    paramSets: context.paramSets ?? {},
    weightKg: Number(context.weightKg),
    activities: context.activities.map((activity) => ({
      ...activity,
      distanceM: activity.distanceM === null ? null : Number(activity.distanceM),
      ascentM: activity.ascentM === null ? null : Number(activity.ascentM),
      pauses: activity.pauses ?? [],
      weightKgUsed: activity.weightKgUsed === null ? null : Number(activity.weightKgUsed),
      effortFinal: Number(activity.effortFinal),
    })),
  };
}

/** 新增或更新的紀錄欄位；時間為 epoch 毫秒 */
export interface ActivityWrite {
  id: string;
  /** null 表示新增 */
  expectedVersion: number | null;
  type: ActivityType;
  source: ActivitySource;
  startedAt: number;
  endedAt: number;
  rawStartedAt: number;
  rawEndedAt: number;
  timezone: string;
  localDate: string;
  elapsedSec: number;
  movingSec: number;
  distanceM: number | null;
  ascentM: number | null;
  descentM: number | null;
  avgSpeedMps: number | null;
  maxSpeedMps: number | null;
  hasTrack: boolean;
  /** 只有 GPS 即時紀錄有值（FR-REC-19、22）；新增後不會改 */
  endReason: EndReason | null;
  /** 暫停時段（FR-REC-17）；手動與匯入為空陣列；新增後不會改 */
  pauses: Pause[];
  note: string | null;
  /** 1–120 字（FR-REC-13） */
  title: string;
  mood: Mood | null;
  /** 有值時以它取代這筆的標籤（FR-REC-15、FR-EDIT-11）；不改標籤時不帶 */
  tagIds?: string[];
  hidden: boolean;
  deletedAt: number | null;
  editedAt: number | null;
}

export interface ResultWrite {
  activityId: string;
  /** null 表示不檢查（同一次寫入剛新增或更新的紀錄） */
  expectedVersion: number | null;
  reason: SnapshotReason;
  computation: ComputationResult;
}

export interface FieldChange {
  field: string;
  before: unknown;
  after: unknown;
}

export interface SavePayload {
  userId: string;
  activity?: ActivityWrite;
  track?: { activityId: string; points: TrackPoints };
  results?: ResultWrite[];
  edit?: { activityId: string; changes: FieldChange[] };
  refreshDates?: string[];
}

export interface SaveResponse {
  /** activityId → 寫入後的 version */
  versions: Record<string, number>;
  /** activityId → 新快照 id */
  snapshots: Record<string, string>;
}

const iso = (ms: number) => new Date(ms).toISOString();
const isoOrNull = (ms: number | null) => (ms === null ? null : iso(ms));

/** 轉成 save_activity_results 的 payload：時間改為 ISO 字串，計算結果攤平 */
export function toRpcPayload(payload: SavePayload): Record<string, unknown> {
  const { activity, results, ...rest } = payload;
  return {
    ...rest,
    activity: activity && {
      ...activity,
      startedAt: iso(activity.startedAt),
      endedAt: iso(activity.endedAt),
      rawStartedAt: iso(activity.rawStartedAt),
      rawEndedAt: iso(activity.rawEndedAt),
      deletedAt: isoOrNull(activity.deletedAt),
      editedAt: isoOrNull(activity.editedAt),
    },
    results: results?.map(({ computation, ...result }) => ({
      ...result,
      ...computation,
      segments: computation.segments.map((segment) => ({
        ...segment,
        startT: iso(segment.startT),
        endT: iso(segment.endT),
      })),
    })),
  };
}

export async function saveActivityResults(
  admin: SupabaseClient,
  payload: SavePayload,
): Promise<SaveResponse> {
  const { data, error } = await admin.rpc('save_activity_results', {
    p_payload: toRpcPayload(payload),
  });
  if (error) throw toSaveError(error);
  return data as SaveResponse;
}

function toSaveError(error: { code?: string }): unknown {
  if (error.code === 'P0409') return new EndpointError('conflict');
  if (error.code === 'P0404') return new EndpointError('not_found');
  // 23503：標籤不是這個使用者的（activity_tags 的外鍵）
  if (error.code === '23503') return new EndpointError('invalid_request');
  return error;
}

/** 確認標籤都屬於 userId；有別人的或不存在的標籤時回傳 invalid_request */
/** save_activity_batch：依序寫入多個 payload，同一個交易，任一失敗全部回滾（FR-EDIT-10） */
export async function saveActivityBatch(
  admin: SupabaseClient,
  payloads: SavePayload[],
): Promise<SaveResponse[]> {
  const { data, error } = await admin.rpc('save_activity_batch', {
    p_payloads: payloads.map(toRpcPayload),
  });
  if (error) throw toSaveError(error);
  return data as SaveResponse[];
}

export async function assertOwnTags(
  admin: SupabaseClient,
  userId: string,
  tagIds: string[],
): Promise<void> {
  const unique = [...new Set(tagIds)];
  if (unique.length === 0) return;
  const { count, error } = await admin
    .from('tags')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .in('id', unique);
  if (error) throw error;
  if (count !== unique.length) throw new EndpointError('invalid_request');
}

/** 讀一筆紀錄的軌跡；限定在 userId 的資料 */
export function trackLoader(admin: SupabaseClient, userId: string) {
  return async (activityId: string): Promise<TrackPoints | null> => {
    const { data, error } = await admin
      .from('activity_tracks')
      .select('points')
      .eq('activity_id', activityId)
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw error;
    return (data?.points as TrackPoints | undefined) ?? null;
  };
}

export interface Profile {
  timezone: string;
  weightKg: number;
}

export async function getProfile(admin: SupabaseClient, userId: string): Promise<Profile> {
  const { data, error } = await admin
    .from('profiles')
    .select('timezone, weight_kg')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new EndpointError('profile_required');
  return { timezone: data.timezone, weightKg: Number(data.weight_kg) };
}

/** 資料庫中的一筆紀錄，加上目前快照的體重 */
export interface StoredActivity extends ActivityWrite {
  expectedVersion: number;
  /** 目前快照使用的體重；還沒有快照時為 null */
  weightKgUsed: number | null;
  /** 目前快照的參數版本；還沒有快照時為 null */
  paramsVersion: string | null;
  /** 目前的標籤，依名稱排序 */
  tags: { id: string; name: string }[];
}

const toMs = (value: string | null) => (value === null ? null : Date.parse(value));
const toNumber = (value: number | string | null) => (value === null ? null : Number(value));

const STORED_ACTIVITY_COLUMNS =
  '*, snapshot:effort_snapshots!activities_current_snapshot_fk(weight_kg_used, params_version), activity_tags(tag:tags(id, name))';

/** 讀一筆屬於 userId 的紀錄（含隱藏與已刪除）；不存在或不屬於本人時回傳 not_found */
export async function getActivity(
  admin: SupabaseClient,
  userId: string,
  activityId: string,
): Promise<StoredActivity> {
  const { data, error } = await admin
    .from('activities')
    .select(STORED_ACTIVITY_COLUMNS)
    .eq('id', activityId)
    .eq('user_id', userId)
    .maybeSingle<StoredActivityRow>();
  if (error) throw error;
  if (!data) throw new EndpointError('not_found');
  return toStoredActivity(data);
}

/** 一次讀多筆屬於 userId 的紀錄（含隱藏與已刪除）；不存在或不屬於本人的 id 不在結果中 */
export async function getActivities(
  admin: SupabaseClient,
  userId: string,
  activityIds: string[],
): Promise<Map<string, StoredActivity>> {
  const { data, error } = await admin
    .from('activities')
    .select(STORED_ACTIVITY_COLUMNS)
    .eq('user_id', userId)
    .in('id', activityIds)
    .returns<StoredActivityRow[]>();
  if (error) throw error;
  return new Map(data.map((row) => [row.id, toStoredActivity(row)]));
}

/** STORED_ACTIVITY_COLUMNS 查回的一列；numeric 欄位可能是字串 */
interface StoredActivityRow {
  id: string;
  version: number;
  type: ActivityType;
  source: ActivitySource;
  started_at: string;
  ended_at: string;
  raw_started_at: string;
  raw_ended_at: string | null;
  timezone: string;
  local_date: string;
  elapsed_sec: number;
  moving_sec: number;
  distance_m: number | string | null;
  ascent_m: number | string | null;
  descent_m: number | string | null;
  avg_speed_mps: number | string | null;
  max_speed_mps: number | string | null;
  has_track: boolean;
  end_reason: EndReason | null;
  pauses: Pause[] | null;
  note: string | null;
  title: string;
  mood: Mood | null;
  hidden: boolean;
  deleted_at: string | null;
  edited_at: string | null;
  snapshot: { weight_kg_used: number | string; params_version: string | null } | null;
  activity_tags: { tag: { id: string; name: string } | null }[] | null;
}

function toStoredActivity(data: StoredActivityRow): StoredActivity {
  return {
    id: data.id,
    expectedVersion: data.version,
    type: data.type,
    source: data.source,
    startedAt: Date.parse(data.started_at),
    endedAt: Date.parse(data.ended_at),
    rawStartedAt: Date.parse(data.raw_started_at),
    rawEndedAt: Date.parse(data.raw_ended_at ?? data.ended_at),
    timezone: data.timezone,
    localDate: data.local_date,
    elapsedSec: data.elapsed_sec,
    movingSec: data.moving_sec,
    distanceM: toNumber(data.distance_m),
    ascentM: toNumber(data.ascent_m),
    descentM: toNumber(data.descent_m),
    avgSpeedMps: toNumber(data.avg_speed_mps),
    maxSpeedMps: toNumber(data.max_speed_mps),
    hasTrack: data.has_track,
    endReason: data.end_reason ?? null,
    pauses: data.pauses ?? [],
    note: data.note,
    title: data.title,
    mood: data.mood,
    hidden: data.hidden,
    deletedAt: toMs(data.deleted_at),
    editedAt: toMs(data.edited_at),
    weightKgUsed: toNumber(data.snapshot?.weight_kg_used ?? null),
    paramsVersion: data.snapshot?.params_version ?? null,
    tags: (data.activity_tags ?? [])
      .flatMap(({ tag }) => (tag ? [tag] : []))
      .toSorted((a, b) => a.name.localeCompare(b.name)),
  };
}

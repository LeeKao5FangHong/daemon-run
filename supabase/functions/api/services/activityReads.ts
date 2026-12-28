// 紀錄的讀取：列表、最近刪除、最長距離、詳情（FR-HIST-01..16、FR-DTL-01..04、FR-EDIT-08、13）。
// 用使用者 token 建立的 client 查詢，受 RLS 限制只看得到本人的紀錄；欄位明列，不含努力值（FR-EFF-05）。
import type { SupabaseClient } from '@supabase/supabase-js';

import { EndpointError } from '../../_shared/errors.ts';
import type {
  ActivityDetailResponse,
  ActivityListResponse,
  ActivitySort,
  ActivitySummary,
  DeletedActivityListResponse,
  MaxDistanceResponse,
  KcalBreakdownRow,
} from '../../../../src/types/api/activities.ts';
import type { ActivityType, Mood, SegmentStatus } from '../../../../src/types/enums.ts';
import { RESTORE_WINDOW_MS } from './activityWrites.ts';
import { toEpochMs, toEpochMsOrNull } from './convert.ts';

const DAY_MS = 86_400_000;

export const ACTIVITY_COLUMNS =
  'id, version, type, source, started_at, ended_at, local_date, elapsed_sec, moving_sec, distance_m, ascent_m, avg_speed_mps, kcal, has_track, hidden, edited_at, note, title, mood';

export interface ActivityRow {
  id: string;
  version: number;
  type: ActivityType;
  source: ActivitySummary['source'];
  started_at: string;
  ended_at: string | null;
  local_date: string;
  elapsed_sec: number;
  moving_sec: number;
  distance_m: number | null;
  ascent_m: number | null;
  avg_speed_mps: number | null;
  kcal: number;
  has_track: boolean;
  hidden: boolean;
  edited_at: string | null;
  note: string | null;
  title: string;
  mood: Mood | null;
}

export function toActivitySummary(row: ActivityRow): ActivitySummary {
  return {
    id: row.id,
    version: row.version,
    type: row.type,
    source: row.source,
    startedAt: toEpochMs(row.started_at),
    endedAt: toEpochMsOrNull(row.ended_at),
    localDate: row.local_date,
    elapsedSec: row.elapsed_sec,
    movingSec: row.moving_sec,
    distanceM: row.distance_m,
    ascentM: row.ascent_m,
    avgSpeedMps: row.avg_speed_mps,
    kcal: row.kcal,
    hasTrack: row.has_track,
    hidden: row.hidden,
    editedAt: toEpochMsOrNull(row.edited_at),
    note: row.note,
    title: row.title,
    mood: row.mood,
  };
}

export interface ListOptions {
  /** 去除前後空白後比對；# 開頭只比對標籤名稱（FR-HIST-12） */
  keyword?: string;
  /** 符合任一類型（FR-HIST-03） */
  types?: ActivityType[];
  /** 符合任一心情；沒有心情的不列入（FR-HIST-13） */
  moods?: Mood[];
  /** 有任一標籤的紀錄（FR-HIST-08） */
  tagIds?: string[];
  includeHidden: boolean;
  /** 公尺，兩端都包含；有條件時沒有距離的不列入（FR-HIST-14） */
  minDistanceM?: number;
  maxDistanceM?: number;
  /** 使用者時區的日期，兩端都包含（FR-HIST-06） */
  fromDate?: string;
  toDate?: string;
  sort: ActivitySort;
  cursor?: string;
  limit: number;
}

/** list_activities 回傳的一筆：時間為資料庫的 ISO 字串，cursor 是這筆之後接續的位置 */
type ListedRow = ActivityRow & { deleted_at: string | null; cursor: ListCursor };

interface ListCursor {
  /** 排序值（距離或熱量）的資料庫文字表示；日期排序或沒有值時為 null */
  v: string | null;
  /** started_at 的資料庫文字表示 */
  at: string;
  id: string;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// 游標裡的值是資料庫 numeric::text 與 timestamptz::text 的輸出；格式不符的在送進資料庫前擋下，回 400 而不是轉型失敗的 500
const NUMERIC_TEXT_PATTERN = /^-?\d+(\.\d+)?$/;
const TIMESTAMPTZ_TEXT_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})(?:\.\d{1,6})?(?:Z|[+-](\d{2})(?::(\d{2}))?(?::(\d{2}))?)$/;
// PostgreSQL 接受的時區位移上限是 ±15:59:59，超過時轉型失敗
const MAX_OFFSET_HOURS = 15;

/** 日期、時間與時區位移都要在範圍內（例如沒有 2 月 30 日、沒有 +16 時區），資料庫才轉得成 timestamptz */
function isTimestamptzText(value: string): boolean {
  const match = TIMESTAMPTZ_TEXT_PATTERN.exec(value);
  if (!match) return false;
  const [year, month, day, hour, minute, second] = match.slice(1, 7).map(Number);
  // 沒有位移（Z）或省略的分、秒視為 0
  const [offsetHour, offsetMinute, offsetSecond] = match
    .slice(7, 10)
    .map((part) => Number(part ?? 0));
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    hour < 24 &&
    minute < 60 &&
    second < 60 &&
    offsetHour <= MAX_OFFSET_HOURS &&
    offsetMinute < 60 &&
    offsetSecond < 60
  );
}

/** 游標對前端是不透明字串：base64url 的 { sort, v, at, id }（design.md「排序游標帶排序值與開始時間字串」） */
export function encodeListCursor(sort: ActivitySort, cursor: ListCursor): string {
  const json = JSON.stringify({ sort, v: cursor.v, at: cursor.at, id: cursor.id });
  return btoa(String.fromCharCode(...new TextEncoder().encode(json)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

/** 格式錯誤或與這次排序不同的游標回傳 invalid_request */
export function decodeListCursor(value: string, sort: ActivitySort): ListCursor {
  try {
    const base64 = value.replaceAll('-', '+').replaceAll('_', '/');
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (typeof parsed !== 'object' || parsed === null) throw new Error('bad cursor');
    const { sort: cursorSort, v, at, id } = parsed as Record<string, unknown>;
    if (cursorSort !== sort) throw new Error('sort mismatch');
    if (v !== null && (typeof v !== 'string' || !NUMERIC_TEXT_PATTERN.test(v))) {
      throw new Error('bad value');
    }
    if (typeof at !== 'string' || !isTimestamptzText(at)) throw new Error('bad time');
    if (typeof id !== 'string' || !UUID_PATTERN.test(id)) throw new Error('bad id');
    return { v, at, id };
  } catch {
    throw new EndpointError('invalid_request');
  }
}

// 沒有任何標籤符合時用的標籤 id：不會有紀錄掛在上面，結果為空
const NO_TAG_ID = '00000000-0000-0000-0000-000000000000';

/** 搜尋是「#標籤 #標籤」（兩個以上）時，換成這些標籤的 id（符合任一個）；不是則回傳 null */
async function multiTagSearch(db: SupabaseClient, keyword?: string): Promise<string[] | null> {
  const words = (keyword ?? '').trim().split(/\s+/);
  if (words.length < 2 || !words.every((word) => word.length > 1 && word.startsWith('#'))) {
    return null;
  }
  const names = new Set(words.map((word) => word.slice(1).toLowerCase()));
  const { data, error } = await db.from('tags').select('id, name');
  if (error) throw error;
  const ids = (data as { id: string; name: string }[])
    .filter((tag) => names.has(tag.name.toLowerCase()))
    .map((tag) => tag.id);
  return ids.length > 0 ? ids : [NO_TAG_ID];
}

async function queryList(
  db: SupabaseClient,
  deleted: boolean,
  options: ListOptions,
): Promise<{ rows: ListedRow[]; nextCursor: string | null }> {
  const after = options.cursor ? decodeListCursor(options.cursor, options.sort) : null;
  const multi = await multiTagSearch(db, options.keyword);
  const { data, error } = await db.rpc('list_activities', {
    p_deleted: deleted,
    p_keyword: multi ? null : (options.keyword ?? null),
    p_types: options.types ?? null,
    p_moods: options.moods ?? null,
    p_tag_ids: multi ? multi : (options.tagIds ?? null),
    p_include_hidden: options.includeHidden,
    p_min_distance_m: options.minDistanceM ?? null,
    p_max_distance_m: options.maxDistanceM ?? null,
    p_from_date: options.fromDate ?? null,
    p_to_date: options.toDate ?? null,
    p_sort: options.sort,
    p_after: after,
    p_limit: options.limit,
  });
  if (error) throw error;
  const rows = data as ListedRow[];
  const page = rows.slice(0, options.limit);
  const last = page.at(-1);
  return {
    rows: page,
    nextCursor:
      rows.length > options.limit && last ? encodeListCursor(options.sort, last.cursor) : null,
  };
}

/**
 * 列表：未刪除的紀錄，依條件篩選並排序（FR-HIST-01..06、08、12～16）。
 * 由 list_activities 以使用者權限查詢（design.md「列表查詢改用資料庫函式 list_activities」）。
 */
export async function listActivities(
  db: SupabaseClient,
  options: ListOptions,
): Promise<ActivityListResponse> {
  const { rows, nextCursor } = await queryList(db, false, options);
  return { items: rows.map(toActivitySummary), nextCursor };
}

/** 最近刪除：刪除未滿 30 天的紀錄與剩餘天數，條件與排序同列表（FR-EDIT-08、FR-EDIT-13） */
export async function listDeletedActivities(
  db: SupabaseClient,
  options: ListOptions,
  now = Date.now(),
): Promise<DeletedActivityListResponse> {
  const { rows, nextCursor } = await queryList(db, true, options);
  return {
    items: rows.map((row) => {
      const deletedAt = toEpochMs(row.deleted_at!);
      return {
        ...toActivitySummary(row),
        deletedAt,
        remainingDays: Math.min(
          30,
          Math.max(0, Math.ceil((deletedAt + RESTORE_WINDOW_MS - now) / DAY_MS)),
        ),
      };
    }),
    nextCursor,
  };
}

/** 最長距離（FR-HIST-14）：本人未刪除（含已隱藏；excludeHidden 時不含）紀錄的最大距離，沒有時為 0 */
export async function getMaxDistance(
  db: SupabaseClient,
  { excludeHidden = false }: { excludeHidden?: boolean } = {},
): Promise<MaxDistanceResponse> {
  let query = db
    .from('activities')
    .select('distance_m')
    .is('deleted_at', null)
    .neq('status', 'recording')
    .not('distance_m', 'is', null);
  // 個人存取金鑰不讀已隱藏的紀錄
  if (excludeHidden) query = query.eq('hidden', false);
  const { data, error } = await query
    .order('distance_m', { ascending: false })
    .limit(1)
    .returns<{ distance_m: number }[]>();
  if (error) throw error;
  return { maxDistanceM: data[0] ? Number(data[0].distance_m) : 0 };
}

interface DetailRow extends ActivityRow {
  timezone: string;
  descent_m: number | null;
  max_speed_mps: number | null;
  current_snapshot_id: string | null;
}

interface SnapshotRow {
  id: string;
  reason: 'initial' | 'edit' | 'recompute';
  computed_at: string;
  weight_kg_used: number;
  kcal: number;
  kcal_by_met: Record<string, number>;
  kcal_breakdown: KcalBreakdownRow[];
  intensity_minutes: Record<string, number>;
}

interface SegmentRow {
  idx: number;
  start_t: string;
  end_t: string;
  duration_sec: number;
  distance_m: number;
  ascent_m: number;
  avg_speed_mps: number;
  status: SegmentStatus;
}

interface EditRow {
  id: string;
  edited_at: string;
  changes: { field: string; before: unknown; after: unknown }[];
}

interface TagLinkRow {
  tag: { id: string; name: string } | null;
}

/** 詳情：紀錄、標籤、目前快照（熱量明細）、區段、編修紀錄。查不到（含他人、已刪除；excludeHidden 時含已隱藏）回傳 not_found */
export async function getActivityDetail(
  db: SupabaseClient,
  id: string,
  { excludeHidden = false }: { excludeHidden?: boolean } = {},
): Promise<ActivityDetailResponse> {
  let query = db
    .from('activities')
    .select(`${ACTIVITY_COLUMNS}, timezone, descent_m, max_speed_mps, current_snapshot_id`)
    .eq('id', id)
    .is('deleted_at', null);
  // 個人存取金鑰不讀已隱藏的紀錄，視同不存在
  if (excludeHidden) query = query.eq('hidden', false);
  const { data: row, error } = await query.maybeSingle<DetailRow>();
  if (error) throw error;
  if (!row) throw new EndpointError('not_found');

  const snapshotId = row.current_snapshot_id;
  const [snapshot, segments, edits, tags] = await Promise.all([
    snapshotId
      ? db
          .from('effort_snapshots')
          .select(
            'id, reason, computed_at, weight_kg_used, kcal, kcal_by_met, kcal_breakdown, intensity_minutes',
          )
          .eq('id', snapshotId)
          .maybeSingle<SnapshotRow>()
      : Promise.resolve({ data: null, error: null }),
    snapshotId
      ? db
          .from('segments')
          .select('idx, start_t, end_t, duration_sec, distance_m, ascent_m, avg_speed_mps, status')
          .eq('snapshot_id', snapshotId)
          .order('idx')
          .returns<SegmentRow[]>()
      : Promise.resolve({ data: [] as SegmentRow[], error: null }),
    db
      .from('activity_edits')
      .select('id, edited_at, changes')
      .eq('activity_id', id)
      .order('edited_at', { ascending: false })
      .returns<EditRow[]>(),
    db
      .from('activity_tags')
      .select('tag:tags(id, name)')
      .eq('activity_id', id)
      .returns<TagLinkRow[]>(),
  ]);
  if (tags.error) throw tags.error;
  if (snapshot.error) throw snapshot.error;
  if (segments.error) throw segments.error;
  if (edits.error) throw edits.error;

  return {
    activity: {
      ...toActivitySummary(row),
      timezone: row.timezone,
      descentM: row.descent_m,
      maxSpeedMps: row.max_speed_mps,
      tags: tags.data
        .flatMap(({ tag }) => (tag ? [tag] : []))
        .toSorted((a, b) => a.name.localeCompare(b.name)),
    },
    snapshot: snapshot.data
      ? {
          id: snapshot.data.id,
          reason: snapshot.data.reason,
          computedAt: toEpochMs(snapshot.data.computed_at),
          weightKgUsed: snapshot.data.weight_kg_used,
          kcal: snapshot.data.kcal,
          kcalByMet: snapshot.data.kcal_by_met,
          kcalBreakdown: snapshot.data.kcal_breakdown ?? [],
          intensityMinutes: snapshot.data.intensity_minutes,
        }
      : null,
    segments: (segments.data ?? []).map((segment) => ({
      idx: segment.idx,
      startT: toEpochMs(segment.start_t),
      endT: toEpochMs(segment.end_t),
      durationSec: segment.duration_sec,
      distanceM: segment.distance_m,
      ascentM: segment.ascent_m,
      avgSpeedMps: segment.avg_speed_mps,
      status: segment.status,
    })),
    edits: edits.data.map((edit) => ({
      id: edit.id,
      editedAt: toEpochMs(edit.edited_at),
      changes: edit.changes,
    })),
  };
}

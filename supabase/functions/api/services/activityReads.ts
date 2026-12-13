// 紀錄的讀取：列表、最近刪除、詳情（FR-HIST-01..04、08、09、FR-DTL-01..04、FR-EDIT-08）。
// 用使用者 token 建立的 client 查詢，受 RLS 限制只看得到本人的紀錄；欄位明列，不含努力值（FR-EFF-05）。
import type { SupabaseClient } from '@supabase/supabase-js';

import { EndpointError } from '../../_shared/errors.ts';
import type {
  ActivityDetailResponse,
  ActivityListResponse,
  ActivitySummary,
  DeletedActivity,
  KcalBreakdownRow,
} from '../../../../src/types/api/activities.ts';
import type { ActivityType, Mood, SegmentStatus } from '../../../../src/types/enums.ts';
import { RESTORE_WINDOW_MS } from './activityWrites.ts';
import { decodeCursor, encodeCursor, toEpochMs, toEpochMsOrNull } from './convert.ts';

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

interface ListOptions {
  type?: ActivityType;
  /** 有任一標籤的紀錄（FR-HIST-08） */
  tagIds?: string[];
  includeHidden: boolean;
  cursor?: string;
  limit: number;
}

/** 新到舊（started_at、id 遞減），未刪除；cursor 是上一頁最後一筆的位置 */
export async function listActivities(
  db: SupabaseClient,
  { type, tagIds, includeHidden, cursor, limit }: ListOptions,
): Promise<ActivityListResponse> {
  const filterByTags = tagIds !== undefined && tagIds.length > 0;
  // 依標籤篩選時以 inner join 只留下有任一標籤的紀錄；一筆紀錄符合多個標籤也只回傳一次
  let query = db
    .from('activities')
    .select(filterByTags ? `${ACTIVITY_COLUMNS}, activity_tags!inner(tag_id)` : ACTIVITY_COLUMNS)
    .is('deleted_at', null)
    .neq('status', 'recording')
    .order('started_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit + 1);
  if (type) query = query.eq('type', type);
  if (filterByTags) query = query.in('activity_tags.tag_id', tagIds);
  if (!includeHidden) query = query.eq('hidden', false);
  if (cursor) {
    const after = decodeCursor(cursor);
    const at = new Date(after.at).toISOString();
    query = query.or(`started_at.lt.${at},and(started_at.eq.${at},id.lt.${after.id})`);
  }

  const { data, error } = await query.returns<ActivityRow[]>();
  if (error) throw error;
  const page = data.slice(0, limit).map(toActivitySummary);
  const last = page.at(-1);
  return {
    items: page,
    nextCursor:
      data.length > limit && last ? encodeCursor({ at: last.startedAt, id: last.id }) : null,
  };
}

/** 最近刪除：刪除未滿 30 天的紀錄與剩餘天數（FR-EDIT-08） */
export async function listDeletedActivities(
  db: SupabaseClient,
  now = Date.now(),
): Promise<{ items: DeletedActivity[] }> {
  const { data, error } = await db
    .from('activities')
    .select(`${ACTIVITY_COLUMNS}, deleted_at`)
    .not('deleted_at', 'is', null)
    .gt('deleted_at', new Date(now - RESTORE_WINDOW_MS).toISOString())
    .order('deleted_at', { ascending: false })
    .returns<(ActivityRow & { deleted_at: string })[]>();
  if (error) throw error;
  return {
    items: data.map((row) => {
      const deletedAt = toEpochMs(row.deleted_at);
      return {
        ...toActivitySummary(row),
        deletedAt,
        remainingDays: Math.max(0, Math.ceil((deletedAt + RESTORE_WINDOW_MS - now) / DAY_MS)),
      };
    }),
  };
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

/** 詳情：紀錄、標籤、目前快照（熱量明細）、區段、編修紀錄。查不到（含他人、已刪除）回傳 not_found */
export async function getActivityDetail(
  db: SupabaseClient,
  id: string,
): Promise<ActivityDetailResponse> {
  const { data: row, error } = await db
    .from('activities')
    .select(`${ACTIVITY_COLUMNS}, timezone, descent_m, max_speed_mps, current_snapshot_id`)
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle<DetailRow>();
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

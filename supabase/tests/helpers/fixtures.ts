// 用 service role 替測試帳號準備資料，涵蓋每張屬於使用者的 public 表。
// 刪除帳號時外鍵會連帶刪除這些列；badges 不屬於任何使用者，要另外呼叫 cleanup 刪除。
import { randomUUID } from 'node:crypto';

import type { SupabaseClient } from '@supabase/supabase-js';

import type { ActivitySource, ActivityType } from '../../../src/types/enums.ts';
import { saveActivityResults, type ActivityWrite } from '../../functions/_shared/activityStore.ts';
import { computeActivity } from '../../functions/_shared/compute.ts';
import { buildGpx } from '../../functions/_shared/gpx.ts';
import { PARAMS_2026_12_03 } from './params.ts';
import { createAdminClient } from './testUser.ts';

/** 與 supabase/seed.sql 相同的 ParamSet 版本 */
export const SEED_PARAMS_VERSION = '2026-12-03.1';

export interface SeededData {
  activityId: string;
  snapshotId: string;
  badgeId: string;
  /** 刪除這次建立的徽章；使用者的資料由刪除帳號連帶刪除 */
  cleanup: () => Promise<void>;
}

async function insertOne<T>(
  admin: SupabaseClient,
  table: string,
  row: Record<string, unknown>,
  returning = 'id',
): Promise<T> {
  const { data, error } = await admin.from(table).insert(row).select(returning).single();
  if (error) throw new Error(`準備 ${table} 失敗：${error.message}`);
  return data as T;
}

/** 替 userId 在每張 public 使用者資料表各建立一列。internal 不在 API 開放的 schema，無法經由 API 寫入 */
export async function seedUserData(userId: string): Promise<SeededData> {
  const admin = createAdminClient();

  await insertOne(admin, 'profiles', {
    id: userId,
    nickname: '測試帳號',
    weight_kg: 60,
    timezone: 'Asia/Taipei',
  });
  // 改一次目標，兩張目標變更紀錄各有一列（20261219010000_goal_changes_next_period.sql）
  const { error: goalError } = await admin
    .from('profiles')
    .update({ weekly_goal_count: 3, daily_goal_minutes: 30 })
    .eq('id', userId);
  if (goalError) throw goalError;

  const activity = await insertOne<{ id: string }>(admin, 'activities', {
    user_id: userId,
    title: '測試紀錄',
    type: 'run',
    source: 'gpx',
    started_at: '2026-12-01T10:00:00Z',
    ended_at: '2026-12-01T10:30:00Z',
    raw_started_at: '2026-12-01T10:00:00Z',
    raw_ended_at: '2026-12-01T10:30:00Z',
    timezone: 'Asia/Taipei',
    local_date: '2026-12-01',
    elapsed_sec: 1800,
    moving_sec: 1800,
    distance_m: 5000,
    kcal: 300,
    has_track: true,
  });

  const snapshot = await insertOne<{ id: string }>(admin, 'effort_snapshots', {
    activity_id: activity.id,
    user_id: userId,
    params_version: SEED_PARAMS_VERSION,
    reason: 'initial',
    weight_kg_used: 60,
    kcal: 300,
  });

  const badge = await insertOne<{ id: string }>(admin, 'badges', {
    name: '測試徽章',
    description: '測試用',
    icon_url: 'https://example.com/badge.png',
    category: 'count',
    rule: { metric: 'activity_count', threshold: 1 },
    status: 'active',
  });

  const tag = await insertOne<{ id: string }>(admin, 'tags', { user_id: userId, name: '測試標籤' });

  const rows: [string, Record<string, unknown>][] = [
    ['activity_tags', { activity_id: activity.id, tag_id: tag.id, user_id: userId }],
    ['activity_tracks', { activity_id: activity.id, user_id: userId, points: { t: [] } }],
    [
      'activity_edits',
      {
        activity_id: activity.id,
        user_id: userId,
        changes: [{ field: 'note', before: null, after: 'x' }],
      },
    ],
    [
      'segments',
      {
        snapshot_id: snapshot.id,
        idx: 0,
        user_id: userId,
        start_t: '2026-12-01T10:00:00Z',
        end_t: '2026-12-01T10:01:00Z',
        duration_sec: 60,
        distance_m: 170,
        ascent_m: 0,
        avg_speed_mps: 2.8,
        status: 'counted',
      },
    ],
    ['daily_summaries', { user_id: userId, local_date: '2026-12-01', kcal: 300 }],
    [
      'notifications',
      { user_id: userId, type: 'weekly_goal', channels: ['in_app'], title: '測試', body: '測試' },
    ],
    ['notification_prefs', { user_id: userId }],
    ['user_badges', { user_id: userId, badge_id: badge.id }],
  ];
  for (const [table, row] of rows) {
    const { error } = await admin.from(table).insert(row);
    if (error) throw new Error(`準備 ${table} 失敗：${error.message}`);
  }

  return {
    activityId: activity.id,
    snapshotId: snapshot.id,
    badgeId: badge.id,
    cleanup: async () => {
      const { error } = await admin.from('badges').delete().eq('id', badge.id);
      if (error) throw error;
    },
  };
}

export interface RecordOptions {
  type?: ActivityType;
  source?: ActivitySource;
  /** 當地日期；開始時間為該日台北時間 10:00 加上 startOffsetMin 分鐘 */
  localDate: string;
  startOffsetMin?: number;
  elapsedSec?: number;
  distanceM?: number | null;
  ascentM?: number | null;
}

/** 以台北時區的手動紀錄建立一筆已計算的紀錄（以 ParamSet 初版計算；沒有距離時用最低速度區間） */
export function recordWrite(options: RecordOptions): ActivityWrite {
  const startedAt =
    Date.parse(`${options.localDate}T02:00:00Z`) + (options.startOffsetMin ?? 0) * 60_000;
  const elapsedSec = options.elapsedSec ?? 1800;
  return {
    id: randomUUID(),
    expectedVersion: null,
    type: options.type ?? 'run',
    source: options.source ?? 'manual',
    startedAt,
    endedAt: startedAt + elapsedSec * 1000,
    rawStartedAt: startedAt,
    rawEndedAt: startedAt + elapsedSec * 1000,
    timezone: 'Asia/Taipei',
    localDate: options.localDate,
    elapsedSec,
    movingSec: elapsedSec,
    distanceM: options.distanceM ?? null,
    ascentM: options.ascentM ?? null,
    descentM: null,
    avgSpeedMps: null,
    maxSpeedMps: null,
    hasTrack: (options.source ?? 'manual') !== 'manual',
    endReason: null,
    pauses: [],
    note: null,
    title: '測試紀錄',
    mood: null,
    hidden: false,
    deletedAt: null,
    editedAt: null,
  };
}

/** 寫入一筆紀錄、快照與每日彙總，回傳紀錄 id */
export async function insertRecord(userId: string, options: RecordOptions): Promise<string> {
  const activity = recordWrite(options);
  const computation = computeActivity(
    { ...activity, activityId: activity.id, weightKg: 60, track: null, pauses: [] },
    PARAMS_2026_12_03,
    { dailyEffortBefore: 0 },
  );
  await saveActivityResults(createAdminClient(), {
    userId,
    activity,
    track: activity.hasTrack
      ? {
          activityId: activity.id,
          points: { t: [], lat: [], lon: [], altM: [], hAccM: [], vAccM: [], speedMps: [] },
        }
      : undefined,
    results: [{ activityId: activity.id, expectedVersion: null, reason: 'initial', computation }],
    refreshDates: [activity.localDate],
  });
  return activity.id;
}

/**
 * 建立個人資料（體重 60 kg、台北時區）。每週目標不是預設 1 時，另補一筆很久以前就生效的
 * 變更紀錄，所有週都以這個目標判斷（FR-TRD-06）
 */
export async function insertProfile(userId: string, weeklyGoalCount = 1): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin.from('profiles').insert({
    id: userId,
    nickname: '測試',
    weight_kg: 60,
    timezone: 'Asia/Taipei',
    weekly_goal_count: weeklyGoalCount,
  });
  if (error) throw error;
  if (weeklyGoalCount === 1) return;
  const { error: changeError } = await admin.from('weekly_goal_changes').insert({
    user_id: userId,
    weekly_goal_count: weeklyGoalCount,
    effective_week_start: '2000-01-03',
  });
  if (changeError) throw changeError;
}

/** 台北時區今天的日期（YYYY-MM-DD） */
export function taipeiToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date());
}

/** 日期加減天數 */
export function addDays(localDate: string, days: number): string {
  return new Date(Date.parse(`${localDate}T00:00:00Z`) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

/** 該日期所在週的週一 */
export function mondayOf(localDate: string): string {
  const weekday = new Date(`${localDate}T00:00:00Z`).getUTCDay();
  return addDays(localDate, -((weekday + 6) % 7));
}

/** 每 10 秒一點、約 9 km/h 往北的 GPX 文字，從 startIso 開始共 minutes 分鐘 */
export function sampleGpx(startIso: string, minutes: number): string {
  const start = Date.parse(startIso);
  return buildGpx(
    Array.from({ length: minutes * 6 + 1 }, (_, i) => ({
      lat: 25 + i * 0.000225,
      lon: 121.5,
      ele: 10 + (i % 2),
      time: start + i * 10_000,
    })),
  );
}

/** multipart 表單：file、type 與選填的 confirmDuplicate */
export function gpxForm(
  content: string | Uint8Array<ArrayBuffer>,
  options: { fileName?: string; type?: string; confirmDuplicate?: boolean } = {},
): FormData {
  const form = new FormData();
  form.append(
    'file',
    new File([content], options.fileName ?? 'activity.gpx', { type: 'application/gpx+xml' }),
  );
  form.append('type', options.type ?? 'run');
  if (options.confirmDuplicate) form.append('confirmDuplicate', 'true');
  return form;
}

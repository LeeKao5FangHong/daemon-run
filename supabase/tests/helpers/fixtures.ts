// 用 service role 替測試帳號準備資料，涵蓋每張屬於使用者的 public 表。
// 刪除帳號時外鍵會連帶刪除這些列；badges 不屬於任何使用者，要另外呼叫 cleanup 刪除。
import type { SupabaseClient } from '@supabase/supabase-js';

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

  const activity = await insertOne<{ id: string }>(admin, 'activities', {
    user_id: userId,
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

  const rows: [string, Record<string, unknown>][] = [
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

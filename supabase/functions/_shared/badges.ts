// 徽章判斷（FR-BADGE-04、06；06-badge/badge.md）。judgeBadges 是純計算，evaluateBadges 負責讀寫。
import type { SupabaseClient } from '@supabase/supabase-js';

import type { ActivityType } from '../../../src/types/enums.ts';
import { createNotification } from './notify.ts';

export interface BadgeGrant {
  badgeId: string;
  action: 'grant' | 'revoke';
}

const METRICS = ['activity_count', 'distance', 'duration', 'kcal', 'active_weeks'] as const;

export type BadgeMetric = (typeof METRICS)[number];

/** badges.rule；threshold 用畫面上的單位：次、公里、分鐘、大卡、週 */
export interface BadgeRule {
  metric: BadgeMetric;
  threshold: number;
  activityType?: ActivityType;
}

export interface BadgeDefinition {
  id: string;
  name: string;
  rule: unknown;
  category?: string;
  /** 期間限定用；只計算這段時間內開始的紀錄，結束時間不含 */
  starts_at?: string | null;
  ends_at?: string | null;
}

/** 未隱藏、未刪除的一筆紀錄 */
export interface CountedActivity {
  type: ActivityType;
  distanceM: number | null;
  movingSec: number;
  kcal: number;
  startedAt?: string;
}

function inPeriod({ starts_at, ends_at }: BadgeDefinition, { startedAt }: CountedActivity) {
  if (!starts_at && !ends_at) return true;
  const time = Date.parse(startedAt ?? '');
  return (!starts_at || time >= Date.parse(starts_at)) && (!ends_at || time < Date.parse(ends_at));
}

export interface BadgeProgress {
  badgeId: string;
  name: string;
  progress: number;
  /** 這次達到門檻且之前沒拿過 */
  reached: boolean;
}

export function parseBadgeRule(rule: unknown): BadgeRule | null {
  const value = rule as Partial<BadgeRule> | null;
  if (!value || !METRICS.includes(value.metric as BadgeMetric)) return null;
  if (typeof value.threshold !== 'number' || value.threshold <= 0) return null;
  return value as BadgeRule;
}

// active_weeks 的算法還沒決定（change 的 Open questions 第 9 項），先不判斷
const totals: Partial<Record<BadgeMetric, (activities: CountedActivity[]) => number>> = {
  activity_count: (activities) => activities.length,
  distance: (activities) => activities.reduce((sum, a) => sum + (a.distanceM ?? 0), 0) / 1000,
  duration: (activities) => activities.reduce((sum, a) => sum + a.movingSec, 0) / 60,
  kcal: (activities) => activities.reduce((sum, a) => sum + a.kcal, 0),
};

/** 每個可判斷的徽章算出目前進度；已拿過的只更新進度，不收回也不重發（NFR-BADGE-02） */
export function judgeBadges(
  badges: BadgeDefinition[],
  activities: CountedActivity[],
  earnedIds: Set<string>,
): BadgeProgress[] {
  return badges.flatMap((badge) => {
    const { id, name, rule, category, starts_at, ends_at } = badge;
    // 期限沒填齊就不判斷，否則任何一天的紀錄都會拿到
    if (category === 'limited' && (!starts_at || !ends_at)) return [];
    const parsed = parseBadgeRule(rule);
    const total = parsed && totals[parsed.metric];
    if (!parsed || !total) return [];
    const counted = activities.filter(
      (a) => (!parsed.activityType || a.type === parsed.activityType) && inPeriod(badge, a),
    );
    const value = total(counted);
    return [
      {
        badgeId: id,
        name,
        // 無條件捨去，避免顯示「100 / 100」卻還沒拿到；1e-9 抵銷浮點誤差
        progress: Math.floor(value * 10 + 1e-9) / 10,
        reached: !earnedIds.has(id) && value + 1e-9 >= parsed.threshold,
      },
    ];
  });
}

/** PostgREST 一次最多回傳的筆數 */
const PAGE_SIZE = 1000;

async function loadActivities(admin: SupabaseClient, userId: string): Promise<CountedActivity[]> {
  const all: CountedActivity[] = [];
  for (let start = 0; ; start += PAGE_SIZE) {
    const { data, error } = await admin
      .from('activities')
      .select('type, distance_m, moving_sec, kcal, started_at')
      .eq('user_id', userId)
      .eq('hidden', false)
      .is('deleted_at', null)
      .order('id')
      .range(start, start + PAGE_SIZE - 1);
    if (error) throw error;
    all.push(
      ...data.map((row) => ({
        type: row.type as ActivityType,
        distanceM: row.distance_m === null ? null : Number(row.distance_m),
        movingSec: row.moving_sec,
        kcal: Number(row.kcal),
        startedAt: row.started_at as string,
      })),
    );
    if (data.length < PAGE_SIZE) return all;
  }
}

async function judgeAndSave(
  admin: SupabaseClient,
  userId: string,
  activityId: string,
): Promise<{ id: string; name: string }[]> {
  const badges = await admin
    .from('badges')
    // 上下架目前手動改 status（自動上下架 FR-BADGE-07 是後續版本）
    .select('id, name, rule, category, starts_at, ends_at')
    .eq('status', 'active');
  if (badges.error) throw badges.error;
  if (badges.data.length === 0) return [];

  const [activities, owned] = await Promise.all([
    loadActivities(admin, userId),
    admin.from('user_badges').select('badge_id, granted_at').eq('user_id', userId),
  ]);
  if (owned.error) throw owned.error;

  const earned = new Set(
    owned.data.filter((row) => row.granted_at !== null).map((row) => row.badge_id as string),
  );
  const results = judgeBadges(badges.data as BadgeDefinition[], activities, earned);
  if (results.length === 0) return [];

  const saved = await admin.rpc('save_badge_results', {
    p_user_id: userId,
    p_activity_id: activityId,
    p_rows: results.map(({ badgeId, progress, reached }) => ({ badgeId, progress, reached })),
  });
  if (saved.error) throw saved.error;

  const granted = new Set(saved.data as string[]);
  return results
    .filter((r) => granted.has(r.badgeId))
    .map((r) => ({ id: r.badgeId, name: r.name }));
}

/**
 * 紀錄新增、編修或改變狀態後呼叫，回傳這次新獲得的徽章（FR-BADGE-04、05）。
 * 紀錄此時已經存好，所以這裡失敗只記錄下來、不往外丟，否則使用者重送會多一筆紀錄；
 * 進度與徽章會在下一次紀錄變動時補上。
 */
export async function evaluateBadges(
  admin: SupabaseClient,
  userId: string,
  activityId: string,
): Promise<BadgeGrant[]> {
  let granted: { id: string; name: string }[];
  try {
    granted = await judgeAndSave(admin, userId, activityId);
  } catch (error) {
    console.error('evaluateBadges failed', error);
    return [];
  }

  if (granted.length > 0) {
    try {
      // 同類型通知 24 小時只建一則，所以多枚合併成一則
      await createNotification(admin, {
        userId,
        type: 'badge_earned',
        title: '獲得新徽章',
        body: `你獲得了${granted.map((badge) => `「${badge.name}」`).join('、')}`,
        link: '/badges',
      });
    } catch (error) {
      console.error('badge notification failed', error);
    }
  }

  return granted.map((badge) => ({ badgeId: badge.id, action: 'grant' }));
}

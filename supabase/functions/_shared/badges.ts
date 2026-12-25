// 徽章判斷（FR-BADGE-04、06；06-badge/badge.md）。judgeBadges 是純計算，evaluateBadges 負責讀寫。
import type { SupabaseClient } from '@supabase/supabase-js';

import type { ActivityType } from '../../../src/types/enums.ts';
import { createNotification } from './notify.ts';
import { localDateOf } from './time.ts';

export interface BadgeGrant {
  badgeId: string;
  action: 'grant' | 'revoke';
}

const METRICS = [
  'activity_count',
  'distance',
  'duration',
  'kcal',
  'active_days',
  'active_weeks',
] as const;

type StreakMetric = 'active_days' | 'active_weeks';

export type BadgeMetric = (typeof METRICS)[number];

/** badges.rule；threshold 用畫面上的單位：次、公里、分鐘、大卡、天、週 */
export interface BadgeRule {
  metric: BadgeMetric;
  threshold: number;
  activityType?: ActivityType;
}

/** 多條件規則：每一條都達標才取得（例如鐵人三項：健走、跑步、自行車各 100 公里）。
 * 只能用累計類的 metric，不含連續天數、週數；進度是已達標的條件數 */
export interface BadgeConditionsRule {
  conditions: BadgeRule[];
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
  /** 紀錄時區的當地日期（YYYY-MM-DD） */
  localDate?: string;
}

/** 某一週（週一的日期 YYYY-MM-DD）生效的每週目標天數 */
export type WeeklyGoalOf = (monday: string) => number;

/**
 * 每週目標變更紀錄 → 某一週的目標：生效週不晚於該週週一的最後一筆，沒有時為預設 1（FR-TRD-06）
 */
export function weeklyGoalResolver(
  changes: { count: number; effectiveFrom: string }[],
): WeeklyGoalOf {
  const sorted = changes.toSorted((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
  return (monday) => sorted.findLast((change) => change.effectiveFrom <= monday)?.count ?? 1;
}

/** 週一起算的週序號；1970-01-01 是週四 */
export function weekOf(localDate: string) {
  return Math.floor((Date.parse(localDate) / 86_400_000 + 3) / 7);
}

/** 週序號的週一日期 */
function mondayOfWeek(week: number): string {
  return new Date((week * 7 - 3) * 86_400_000).toISOString().slice(0, 10);
}

/** 1970-01-01 起算的日序號 */
export function dayOf(localDate: string) {
  return Math.floor(Date.parse(localDate) / 86_400_000);
}

/** 連續天數用日序號、連續週數用週序號 */
export const periodOf: Record<StreakMetric, (localDate: string) => number> = {
  active_days: dayOf,
  active_weeks: weekOf,
};

/** 有算數的區間：一天有 1 筆紀錄就算；一週有紀錄的不同日期天數 ≥ 該週生效的每週目標才算（FR-TRD-06） */
function countedPeriods(
  activities: CountedActivity[],
  metric: StreakMetric,
  goalOf: WeeklyGoalOf,
): number[] {
  const datesByPeriod = new Map<number, Set<string>>();
  for (const { localDate = '' } of activities) {
    const period = periodOf[metric](localDate);
    datesByPeriod.set(period, (datesByPeriod.get(period) ?? new Set()).add(localDate));
  }
  return [...datesByPeriod]
    .filter(
      ([period, dates]) => metric === 'active_days' || dates.size >= goalOf(mondayOfWeek(period)),
    )
    .map(([period]) => period)
    .toSorted((a, b) => a - b);
}

// 連續區間數（badge.md「取得規則」；週與趨勢的 internal.personal_records 同一規則）：
// 同一區間多筆只算一次；今天或本週還沒達成不算中斷
function streaks(
  activities: CountedActivity[],
  today: string,
  metric: StreakMetric,
  goalOf: WeeklyGoalOf,
) {
  const toPeriod = periodOf[metric];
  const periods = countedPeriods(activities, metric, goalOf);
  let run = 0;
  let longest = 0;
  periods.forEach((period, i) => {
    run = period === periods[i - 1] + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  });
  const isAlive = periods.length > 0 && periods[periods.length - 1] >= toPeriod(today) - 1;
  return { current: isAlive ? run : 0, longest };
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

/** 多條件規則的解析；格式不對（沒有條件、含連續類 metric、門檻不是正數）回傳 null */
export function parseBadgeConditions(rule: unknown): BadgeRule[] | null {
  const conditions = (rule as Partial<BadgeConditionsRule> | null)?.conditions;
  if (!Array.isArray(conditions) || conditions.length === 0) return null;
  const parsed = conditions.map((condition) => parseBadgeRule(condition));
  const isValid = parsed.every(
    (item) => item !== null && item.metric !== 'active_days' && item.metric !== 'active_weeks',
  );
  return isValid ? (parsed as BadgeRule[]) : null;
}

const totals: Record<
  Exclude<BadgeMetric, StreakMetric>,
  (activities: CountedActivity[]) => number
> = {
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
  /** 使用者今天的當地日期，算目前連續天數、週數用 */
  today = localDateOf(Date.now(), 'UTC'),
  /** 每一週的每週目標；沒傳時每週都是預設 1 */
  goalOf: WeeklyGoalOf = () => 1,
): BadgeProgress[] {
  return badges.flatMap((badge) => {
    const { id, name, rule, category, starts_at, ends_at } = badge;
    // 期限沒填齊就不判斷，否則任何一天的紀錄都會拿到
    if (category === 'limited' && (!starts_at || !ends_at)) return [];
    const conditions = parseBadgeConditions(rule);
    if (conditions) {
      // 每一條各自累計；進度是已達標的條數，全部達標才取得
      const met = conditions.filter((condition) => {
        const own = activities.filter(
          (a) =>
            (!condition.activityType || a.type === condition.activityType) && inPeriod(badge, a),
        );
        return (
          totals[condition.metric as Exclude<BadgeMetric, StreakMetric>](own) + 1e-9 >=
          condition.threshold
        );
      }).length;
      return [
        {
          badgeId: id,
          name,
          progress: met,
          reached: !earnedIds.has(id) && met === conditions.length,
        },
      ];
    }
    const parsed = parseBadgeRule(rule);
    if (!parsed) return [];
    const counted = activities.filter(
      (a) => (!parsed.activityType || a.type === parsed.activityType) && inPeriod(badge, a),
    );
    const isEarned = earnedIds.has(id);
    let value: number;
    // 進度顯示的值；value 是判斷達不達標的值
    let shown: number;
    if (parsed.metric === 'active_days' || parsed.metric === 'active_weeks') {
      // 曾經連續滿門檻就算達成（含補登舊紀錄）；沒拿到前顯示目前區間數，拿到後顯示最長區間數
      const { current, longest } = streaks(counted, today, parsed.metric, goalOf);
      value = longest;
      shown = isEarned || longest >= parsed.threshold ? longest : current;
    } else {
      value = shown = totals[parsed.metric](counted);
    }
    return [
      {
        badgeId: id,
        name,
        // 無條件捨去，避免顯示「100 / 100」卻還沒拿到；1e-9 抵銷浮點誤差
        progress: Math.floor(shown * 10 + 1e-9) / 10,
        reached: !isEarned && value + 1e-9 >= parsed.threshold,
      },
    ];
  });
}

/** PostgREST 一次最多回傳的筆數 */
const PAGE_SIZE = 1000;

type LoadedActivity = CountedActivity & { timezone: string };

async function loadActivities(admin: SupabaseClient, userId: string): Promise<LoadedActivity[]> {
  const all: LoadedActivity[] = [];
  for (let start = 0; ; start += PAGE_SIZE) {
    const { data, error } = await admin
      .from('activities')
      .select('type, distance_m, moving_sec, kcal, started_at, local_date, timezone')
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
        localDate: row.local_date as string,
        timezone: row.timezone as string,
      })),
    );
    if (data.length < PAGE_SIZE) return all;
  }
}

async function judgeAndSave(
  admin: SupabaseClient,
  userId: string,
  activityId: string | null,
): Promise<{ id: string; name: string; iconUrl: string }[]> {
  const badges = await admin
    .from('badges')
    // 上下架目前手動改 status（自動上下架 FR-BADGE-07 是後續版本）
    .select('id, name, icon_url, rule, category, starts_at, ends_at')
    .eq('status', 'active');
  if (badges.error) throw badges.error;
  if (badges.data.length === 0) return [];

  const [activities, owned, weeklyGoals, profile] = await Promise.all([
    loadActivities(admin, userId),
    admin.from('user_badges').select('badge_id, granted_at').eq('user_id', userId),
    admin
      .from('weekly_goal_changes')
      .select('weekly_goal_count, effective_week_start')
      .eq('user_id', userId),
    admin.from('profiles').select('timezone').eq('id', userId),
  ]);
  if (profile.error) throw profile.error;
  if (owned.error) throw owned.error;
  if (weeklyGoals.error) throw weeklyGoals.error;

  const earned = new Set(
    owned.data.filter((row) => row.granted_at !== null).map((row) => row.badge_id as string),
  );
  // 「今天」用個人資料的時區，與趨勢的 internal.personal_records 相同（FR-TRD-06）；
  // 沒有個人資料時退回最近一筆紀錄的時區
  const latest = activities.reduce<LoadedActivity | null>(
    (last, a) => (!last || Date.parse(a.startedAt!) > Date.parse(last.startedAt!) ? a : last),
    null,
  );
  const timeZone =
    (profile.data as { timezone: string }[])[0]?.timezone ?? latest?.timezone ?? 'UTC';
  const today = localDateOf(Date.now(), timeZone);
  const goalOf = weeklyGoalResolver(
    (weeklyGoals.data as { weekly_goal_count: number; effective_week_start: string }[]).map(
      (change) => ({ count: change.weekly_goal_count, effectiveFrom: change.effective_week_start }),
    ),
  );
  const results = judgeBadges(badges.data as BadgeDefinition[], activities, earned, today, goalOf);
  if (results.length === 0) return [];

  const saved = await admin.rpc('save_badge_results', {
    p_user_id: userId,
    p_activity_id: activityId,
    p_rows: results.map(({ badgeId, progress, reached }) => ({ badgeId, progress, reached })),
  });
  if (saved.error) throw saved.error;

  const granted = new Set(saved.data as string[]);
  const iconOf = new Map(badges.data.map((badge) => [badge.id as string, badge.icon_url]));
  return results
    .filter((r) => granted.has(r.badgeId))
    .map((r) => ({
      id: r.badgeId,
      name: r.name,
      iconUrl: (iconOf.get(r.badgeId) as string | undefined) ?? '',
    }));
}

/**
 * 紀錄新增、編修或改變狀態後呼叫，回傳這次新獲得的徽章（FR-BADGE-04、05）。
 * 改了每週目標時也會呼叫，這時沒有觸發的紀錄，activityId 為 null。
 * 紀錄此時已經存好，所以這裡失敗只記錄下來、不往外丟，否則使用者重送會多一筆紀錄；
 * 進度與徽章會在下一次紀錄變動時補上。
 */
export async function evaluateBadges(
  admin: SupabaseClient,
  userId: string,
  activityId: string | null,
): Promise<BadgeGrant[]> {
  let granted: { id: string; name: string; iconUrl: string }[];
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
        // 左側顯示獲得的徽章圖（多枚時用第一枚）
        payload: { icon: { kind: 'badge', iconUrl: granted[0]!.iconUrl } },
      });
    } catch (error) {
      console.error('badge notification failed', error);
    }
  }

  return granted.map((badge) => ({ badgeId: badge.id, action: 'grant' }));
}

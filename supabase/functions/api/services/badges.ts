// 徽章列表（FR-BADGE-01..03）：上架中的徽章與本人的取得時間、進度。
// 進度由 _shared/badges.ts 在紀錄變動時寫入；還沒寫過時 progress 為 null。
import type { SupabaseClient } from '@supabase/supabase-js';

import type { BadgeListResponse } from '../../../../src/types/api/notifications.ts';
import type { BadgeCategory } from '../../../../src/types/enums.ts';
import { parseBadgeConditions, parseBadgeRule, type BadgeMetric } from '../../_shared/badges.ts';
import { localDateOf } from '../../_shared/time.ts';
import { toEpochMsOrNull } from './convert.ts';

interface BadgeRow {
  id: string;
  name: string;
  description: string;
  icon_url: string;
  category: BadgeCategory;
  rule: unknown;
}

const UNITS: Record<BadgeMetric, 'km' | 'kcal' | 'min' | 'times' | 'days' | 'weeks'> = {
  distance: 'km',
  kcal: 'kcal',
  duration: 'min',
  activity_count: 'times',
  active_days: 'days',
  active_weeks: 'weeks',
};

interface UserBadgeRow {
  badge_id: string;
  progress: number;
  granted_at: string | null;
  revoked_at: string | null;
}

// 存的連續天數、週數只在紀錄變動時更新，停止運動後要在讀取時判斷是否已中斷。
// 連續週數看趨勢的目前持續週數（internal.personal_records，依每週目標判斷，FR-TRD-06）
async function isWeekStreakBroken(db: SupabaseClient) {
  const { data, error } = await db.rpc('get_personal_records');
  if (error) throw error;
  return (data as { currentStreakWeeks: number } | null)?.currentStreakWeeks === 0;
}

// 連續天數：最近一筆紀錄的當地日期早於昨天（依那筆紀錄的時區）就算中斷；沒有紀錄也算
async function isDayStreakBroken(db: SupabaseClient, userId: string) {
  const { data, error } = await db
    .from('activities')
    .select('local_date, timezone')
    .eq('user_id', userId)
    .eq('hidden', false)
    .is('deleted_at', null)
    .order('local_date', { ascending: false })
    .limit(1)
    .returns<{ local_date: string; timezone: string }[]>();
  if (error) throw error;
  const last = data[0];
  if (!last) return true;
  const yesterday = new Date(Date.parse(localDateOf(Date.now(), last.timezone)) - 86_400_000)
    .toISOString()
    .slice(0, 10);
  return last.local_date < yesterday;
}

export async function listBadges(
  db: SupabaseClient,
  userId: string,
  q?: string,
): Promise<BadgeListResponse> {
  let badges = db
    .from('badges')
    .select('id, name, description, icon_url, category, rule')
    .eq('status', 'active')
    // 分區內的順序由 sort_order 決定，同值再依名稱
    .order('sort_order')
    .order('name');
  if (q) badges = badges.ilike('name', `%${q.replace(/[%_\\]/g, '\\$&')}%`);

  const [list, mine] = await Promise.all([
    badges.returns<BadgeRow[]>(),
    db
      .from('user_badges')
      .select('badge_id, progress, granted_at, revoked_at')
      .eq('user_id', userId)
      .returns<UserBadgeRow[]>(),
  ]);
  if (list.error) throw list.error;
  if (mine.error) throw mine.error;

  const byBadge = new Map(mine.data.map((row) => [row.badge_id, row]));
  const metrics = new Set(list.data.map((badge) => parseBadgeRule(badge.rule)?.metric));
  const [isDaysBroken, isWeeksBroken] = await Promise.all([
    metrics.has('active_days') ? isDayStreakBroken(db, userId) : false,
    metrics.has('active_weeks') ? isWeekStreakBroken(db) : false,
  ]);
  const isStreakBroken = (metric: 'active_days' | 'active_weeks') =>
    metric === 'active_days' ? isDaysBroken : isWeeksBroken;
  return {
    items: list.data.map((badge) => {
      const own = byBadge.get(badge.id);
      // 撤銷的徽章視為未取得（FR-BADGE-06）
      const earnedAt = own && own.revoked_at === null ? toEpochMsOrNull(own.granted_at) : null;
      const rule = parseBadgeRule(badge.rule);
      // 多條件規則：目標是條件數，單位是「項」，不指定運動類型
      const conditions = parseBadgeConditions(badge.rule);
      return {
        id: badge.id,
        name: badge.name,
        description: badge.description,
        iconUrl: badge.icon_url,
        category: badge.category,
        earnedAt,
        // numeric 欄位可能以字串回傳
        progress: !own
          ? null
          : (rule?.metric === 'active_days' || rule?.metric === 'active_weeks') &&
              earnedAt === null &&
              isStreakBroken(rule.metric)
            ? 0
            : Number(own.progress),
        target: conditions ? conditions.length : (rule?.threshold ?? null),
        unit: conditions ? ('items' as const) : rule ? UNITS[rule.metric] : null,
        activityType: rule?.activityType ?? null,
      };
    }),
  };
}

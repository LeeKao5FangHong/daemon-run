// 徽章列表（FR-BADGE-01..03）：上架中的徽章與本人的取得時間、進度。
// 進度由 _shared/badges.ts 在紀錄變動時寫入；還沒寫過時 progress 為 null。
import type { SupabaseClient } from '@supabase/supabase-js';

import type { BadgeListResponse } from '../../../../src/types/api/notifications.ts';
import type { BadgeCategory } from '../../../../src/types/enums.ts';
import { parseBadgeRule, type BadgeMetric } from '../../_shared/badges.ts';
import { toEpochMsOrNull } from './convert.ts';

interface BadgeRow {
  id: string;
  name: string;
  description: string;
  icon_url: string;
  category: BadgeCategory;
  rule: unknown;
}

const UNITS: Record<BadgeMetric, 'km' | 'kcal' | 'min' | 'times' | 'weeks'> = {
  distance: 'km',
  kcal: 'kcal',
  duration: 'min',
  activity_count: 'times',
  active_weeks: 'weeks',
};

interface UserBadgeRow {
  badge_id: string;
  progress: number;
  granted_at: string | null;
  revoked_at: string | null;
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
    .order('category')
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
  return {
    items: list.data.map((badge) => {
      const own = byBadge.get(badge.id);
      // 撤銷的徽章視為未取得（FR-BADGE-06）
      const earnedAt = own && own.revoked_at === null ? toEpochMsOrNull(own.granted_at) : null;
      const rule = parseBadgeRule(badge.rule);
      return {
        id: badge.id,
        name: badge.name,
        description: badge.description,
        iconUrl: badge.icon_url,
        category: badge.category,
        earnedAt,
        // numeric 欄位可能以字串回傳
        progress: own ? Number(own.progress) : null,
        target: rule?.threshold ?? null,
        unit: rule ? UNITS[rule.metric] : null,
      };
    }),
  };
}

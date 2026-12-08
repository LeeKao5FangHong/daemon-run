// 徽章列表（FR-BADGE-01..03）：上架中的徽章與本人的取得時間、進度。
// 進度的算法屬於 #38；在那之前 user_badges 沒有列，progress 為 null。
import type { SupabaseClient } from '@supabase/supabase-js';

import type { BadgeListResponse } from '../../../../src/types/api/notifications.ts';
import type { BadgeCategory } from '../../../../src/types/enums.ts';
import { toEpochMsOrNull } from './convert.ts';

interface BadgeRow {
  id: string;
  name: string;
  description: string;
  icon_url: string;
  category: BadgeCategory;
}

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
    .select('id, name, description, icon_url, category')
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
      return {
        id: badge.id,
        name: badge.name,
        description: badge.description,
        iconUrl: badge.icon_url,
        category: badge.category,
        earnedAt,
        progress: own ? own.progress : null,
      };
    }),
  };
}

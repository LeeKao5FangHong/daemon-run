import { apiClient } from '@/lib/apiClient';
import { badgeListResponseSchema, type Badge as ApiBadge } from '@/types/api/notifications';

import type { BadgeApi } from './api';
import type { BadgeGroup } from './types';

// 列表分區（docs/specs/06-badge/badge.md「列表分區」）：期間限定為其他；
// 規則指定運動類型，或指標是距離、時長、熱量（單位 km、min、kcal）為運動；其餘為紀錄相關。
// 「新獲得」看的是使用者有沒有看過，在 BadgeListPage 判斷
function groupOf({ category, unit, activityType }: ApiBadge): BadgeGroup {
  if (category === 'limited') return 'other';
  if (activityType !== null) return 'sport';
  return unit === 'km' || unit === 'kcal' || unit === 'min' ? 'sport' : 'record';
}

export const httpBadgeApi: BadgeApi = {
  async getBadges({ q }) {
    const { items } = await apiClient.get('/badges', {
      query: { q: q || undefined },
      schema: badgeListResponseSchema,
    });
    return { items: items.map((badge) => ({ ...badge, group: groupOf(badge) })) };
  },
  async clearMyBadges() {
    await apiClient.delete('/test/badges');
  },
};

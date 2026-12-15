import { apiClient } from '@/lib/apiClient';
import { badgeListResponseSchema, type Badge as ApiBadge } from '@/types/api/notifications';

import type { BadgeApi } from './api';
import type { BadgeGroup } from './types';

// 後端沒有分區欄位，由類型與單位推導（暫定，需和組員確認）。
// 回應也沒有運動類型，所以「第一次跑步」這類次數徽章會分到「紀錄相關」
function groupOf({ category, unit }: ApiBadge): BadgeGroup {
  if (category === 'limited') return 'other';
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
};

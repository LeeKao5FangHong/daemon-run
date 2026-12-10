import { sampleBadgeApi } from './api.sample';
import type { BadgeList, GetBadgesParams } from './types';

export type BadgeApi = {
  // 上架中的徽章與本人的取得時間、進度（FR-BADGE-01..03）
  getBadges(params: GetBadgesParams): Promise<BadgeList>;
};

// 階段二改為 api.http.ts（用 lib/apiClient.ts）；範例版留給測試與開發
export const badgeApi: BadgeApi = sampleBadgeApi;

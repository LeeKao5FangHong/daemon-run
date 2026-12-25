import { httpBadgeApi } from './api.http';
import type { BadgeList, GetBadgesParams } from './types';

export type BadgeApi = {
  // 上架中的徽章與本人的取得時間、進度（FR-BADGE-01..03）
  getBadges(params: GetBadgesParams): Promise<BadgeList>;
  // 測試用：清除自己在後端的徽章紀錄。只有開了測試工具的環境（開發、驗證）有這支 API，正式環境會失敗
  clearMyBadges(): Promise<void>;
};

// 接 /api/v1；範例實作 api.sample.ts 只給測試用（src/test/setup.ts 預設替換成它）。
// 用複本，測試替換 badgeApi 的方法時，api.http.test.ts 測的 httpBadgeApi 不受影響
export const badgeApi: BadgeApi = { ...httpBadgeApi };

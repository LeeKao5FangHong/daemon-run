import type { BadgeCategory } from '@/types/enums';

export type { BadgeCategory };

// 目標值的單位（badge.md 的 rule.metric：次數、距離、時長、熱量、連續週數）
export type BadgeUnit = 'km' | 'kcal' | 'min' | 'times' | 'weeks' | 'days' | 'steps' | 'badges';

// 列表的分區（運動、紀錄相關、其他）。規格沒有這個欄位，目前只存在範例資料（暫定），
// 之後要由後端提供或由前端依規則推導，需先和組員確認
export type BadgeGroup = 'sport' | 'record' | 'other';

export type Badge = {
  id: string;
  name: string;
  // 介紹與取得條件
  description: string;
  iconUrl: string;
  category: BadgeCategory;
  group: BadgeGroup;
  // null 表示尚未取得
  earnedAt: number | null;
  // 目前進度；null 表示還沒有進度資料
  progress: number | null;
  // 目標值與單位，說明卡顯示「目前 / 目標 單位」；沒有門檻的徽章為 null，不顯示進度
  target: number | null;
  unit: BadgeUnit | null;
};

export type GetBadgesParams = {
  // 依名稱搜尋，不分英文大小寫（FR-BADGE-02）；空字串代表不搜尋
  q?: string;
};

export type BadgeList = { items: Badge[] };

import type { ActivityFilters, SortKey } from './types';

export const activityKeys = {
  all: ['activities'] as const,
  list: (filters: ActivityFilters, sort: SortKey, deleted = false) =>
    ['activities', 'list', filters, sort, deleted] as const,
  detail: (id: string) => ['activities', 'detail', id] as const,
  maxDistance: ['activities', 'maxDistance'] as const,
  // 首頁的今日目標與本週進度由本週紀錄算出，紀錄有變動時跟著失效
  home: ['activities', 'home'] as const,
  tags: ['tags'] as const,
};

// 趨勢由紀錄算出來，紀錄有變動時要用 all 讓它失效
export const trendKeys = {
  all: ['trends'] as const,
  profile: ['trends', 'profile'] as const,
  summary: (period: string, anchorDate: string) =>
    ['trends', 'summary', period, anchorDate] as const,
  weekly: (to: string | undefined) => ['trends', 'weekly', to] as const,
  personalRecords: ['trends', 'personal-records'] as const,
};

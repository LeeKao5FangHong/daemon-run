import { sampleActivityApi } from './api.sample';
import type { ActivityPage, GetActivitiesParams, Tag } from './types';

// 實作不回傳已刪除的紀錄，也不回傳努力值（FR-EFF-05）
export type ActivityApi = {
  getActivities(params: GetActivitiesParams): Promise<ActivityPage>;
  getTags(): Promise<Tag[]>;
  // 移到「最近刪除」，30 天內可還原（FR-EDIT-08）
  deleteActivities(ids: string[]): Promise<void>;
};

// 後端完成前使用固定範例資料；串接後改為 api.supabase.ts
export const activityApi: ActivityApi = sampleActivityApi;

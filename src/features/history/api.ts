import { sampleActivityApi } from './api.sample';
import type { ActivityDetail, ActivityPage, GetActivitiesParams, Tag, NewActivity } from './types';

// 實作不回傳已刪除的紀錄，也不回傳努力值（FR-EFF-05）
export type ActivityApi = {
  getActivities(params: GetActivitiesParams): Promise<ActivityPage>;
  // 不存在或不屬於自己的紀錄都丟出 status 404 的 ApiError（NFR-COM-02）
  getActivity(id: string): Promise<ActivityDetail>;
  getTags(): Promise<Tag[]>;
  // 回傳新紀錄的 id；沒出現過的標籤名稱一併建立
  createActivity(input: NewActivity): Promise<string>;
  // GPS 與匯入紀錄的時間、距離不可改（FR-EDIT-02）；改類型或時間時重算熱量（FR-EDIT-01）
  updateActivity(id: string, input: NewActivity): Promise<void>;
  // 自己所有紀錄中最長的距離（公尺），距離篩選的上限用；沒有紀錄時為 0
  getMaxDistanceM(): Promise<number>;
  // 移到「最近刪除」，30 天內可還原（FR-EDIT-08）
  deleteActivities(ids: string[]): Promise<void>;
};

// 後端完成前使用固定範例資料；串接後改為 api.supabase.ts
export const activityApi: ActivityApi = sampleActivityApi;

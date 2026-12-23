import { httpActivityApi } from './api.http';
import type {
  ActivityDetail,
  ActivityPage,
  CreatedActivity,
  GetActivitiesParams,
  Tag,
  NewActivity,
} from './types';

// 實作不回傳已刪除的紀錄，也不回傳努力值（FR-EFF-05）
export type ActivityApi = {
  // deleted 為 true 時只回傳刪除未滿 30 天的紀錄，並帶 remainingDays（FR-EDIT-08）
  getActivities(params: GetActivitiesParams): Promise<ActivityPage>;
  // 不存在或不屬於自己的紀錄都丟出 status 404 的 ApiError（NFR-COM-02）
  getActivity(id: string): Promise<ActivityDetail>;
  getTags(): Promise<Tag[]>;
  // 同名標籤回傳既有的那一個，所以不會重複（FR-REC-15）
  createTag(name: string): Promise<Tag>;
  // 回傳新紀錄的 id 與後端算出的熱量、破紀錄、徽章；沒出現過的標籤名稱一併建立
  createActivity(input: NewActivity): Promise<CreatedActivity>;
  // GPS 與匯入紀錄的時間、距離不可改（FR-EDIT-02）；改類型或時間時重算熱量（FR-EDIT-01）
  // version 過期丟出 409 conflict，資料不變（NFR-EDIT-02）
  updateActivity(id: string, input: NewActivity, version: number): Promise<void>;
  setHidden(id: string, isHidden: boolean, version: number): Promise<void>;
  // 還原「最近刪除」的紀錄；滿 30 天的回傳 404 not_found，全部都不還原（FR-EDIT-08）
  restoreActivities(ids: string[]): Promise<void>;
  // 從所有紀錄移除，紀錄保留（FR-EDIT-12）
  deleteTag(id: string): Promise<void>;
  // 自己所有紀錄中最長的距離（公尺），距離篩選的上限用；沒有紀錄時為 0
  getMaxDistanceM(): Promise<number>;
  // 移到「最近刪除」，30 天內可還原（FR-EDIT-08）
  deleteActivities(ids: string[]): Promise<void>;
};

// 接 /api/v1；範例實作 api.sample.ts 只給測試用（src/test/setup.ts 預設替換成它）。
// 用複本，測試替換 activityApi 的方法時，api.http.test.ts 測的 httpActivityApi 不受影響
export const activityApi: ActivityApi = { ...httpActivityApi };

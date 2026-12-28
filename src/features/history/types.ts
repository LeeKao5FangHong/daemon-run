import type { ActivityType } from '@/types/activity';
import type { CreatedActivityResponse } from '@/types/api/activities';

export type Mood = 'happy' | 'neutral' | 'sad';

export type ViewMode = 'list' | 'grid';

export type Tag = { id: string; name: string };

// 列表只需要 Activity 的部分欄位
export type ActivitySummary = {
  id: string;
  type: ActivityType;
  startedAt: number;
  endedAt: number;
  // 移動時間（秒），首頁的今日運動分鐘用
  movingSec: number;
  // 紀錄時區的當地日期（YYYY-MM-DD），首頁分今天與本週用
  localDate: string;
  distanceM: number | null;
  avgSpeedMps: number | null;
  // 未四捨五入，由後端計算（NFR-KCAL-01）
  kcal: number;
  isHidden: boolean;
  title: string;
  mood: Mood | null;
  // 只有「最近刪除」的紀錄有：還能還原的天數（FR-EDIT-08）
  remainingDays?: number;
};

export type SortKey =
  'default' | 'startAsc' | 'distanceDesc' | 'distanceAsc' | 'kcalDesc' | 'kcalAsc';

export type Selection = {
  selectedIds: ReadonlySet<string>;
  onToggle: (id: string) => void;
};

export type ActivityFilters = {
  // 比對標題與標籤名稱，# 開頭只比對標籤；空字串代表不搜尋
  keyword: string;
  // 以下陣列為空代表不篩選；多選時取任一符合
  types: ActivityType[];
  tagIds: string[];
  moods: Mood[];
  includeHidden: boolean;
  // 公尺；null 代表不限
  minDistanceM: number | null;
  maxDistanceM: number | null;
  // 台灣時間當天 00:00 的時間戳，起訖兩天都包含；null 代表不限
  fromDay: number | null;
  toDay: number | null;
};

export type GetActivitiesParams = ActivityFilters & {
  sort: SortKey;
  cursor: string | null;
  // 查「最近刪除」（刪除未滿 30 天）而不是一般紀錄
  deleted?: boolean;
};

export type ActivityPage = {
  // 依要求的排序，最多 20 筆；沒有排序用數值的紀錄排最後
  items: ActivitySummary[];
  nextCursor: string | null;
};

// 速度區間的熱量；數值由後端提供，前端只顯示（NFR-KCAL-01）
export type KcalBreakdownRow = {
  // 區間上下限（km/h），沒有下限或上限時為 null
  minKmh: number | null;
  maxKmh: number | null;
  met: number;
  durationSec: number;
  // 未四捨五入
  kcal: number;
};

// signal_lost：GPS 訊號中斷（FR-REC-18），不計距離，熱量以最低速度區間計算
export type SegmentStatus = 'counted' | 'idle' | 'over_speed' | 'signal_lost';

export type ActivitySegment = {
  idx: number;
  startAt: number;
  endAt: number;
  status: SegmentStatus;
};

// 紀錄來源（docs/specs/02-activity/README.md）
export type ActivitySource = 'web_gps' | 'gpx' | 'fit' | 'healthkit' | 'manual';

// GPS 軌跡點（WGS84）；順序即行進順序
export type RoutePoint = { lat: number; lng: number };

// 建立紀錄後的結果，給結果畫面顯示熱量、破紀錄、徽章與荷包蛋（FR-REC-06、FR-TRD-05、FR-COIN-07）
export type CreatedActivity = Pick<
  CreatedActivityResponse,
  'activityId' | 'kcal' | 'brokenRecords' | 'badges' | 'coins'
> & { previousRecords?: CreatedActivityResponse['previousRecords'] };

// 建立或編輯紀錄時送出的欄位；熱量、速度由後端計算
export type NewActivity = {
  title: string;
  type: ActivityType;
  startedAt: number;
  endedAt: number;
  // 只有沒填過距離的舊紀錄在編輯時可以維持 null
  distanceM: number | null;
  source: ActivitySource;
  note: string | null;
  tagNames: string[];
  mood: Mood | null;
  // 只有編輯時帶；手動紀錄沒填為 null
  ascentM?: number | null;
  // GPX 匯入：上傳原檔，由後端解析軌跡（FR-REC-02）；confirmDuplicate 是使用者確認仍要匯入（FR-REC-03）
  file?: File;
  confirmDuplicate?: boolean;
};

export type FieldChange = { field: string; before: unknown; after: unknown };

// 一次編修（docs/specs/04-record-edit 的 ActivityEdit）
export type ActivityEdit = { id: string; editedAt: number; changes: FieldChange[] };

export type ActivityDetail = ActivitySummary & {
  // 儲存時帶回，版本過期會回傳 conflict（NFR-EDIT-02）
  version: number;
  // 新到舊
  edits: ActivityEdit[];
  tagNames: string[];
  // 手動輸入的紀錄沒有軌跡，為 null
  route: RoutePoint[] | null;
  note: string | null;
  source: ActivitySource;
  movingSec: number;
  ascentM: number | null;
  weightKg: number;
  kcalBreakdown: KcalBreakdownRow[];
  segments: ActivitySegment[];
};

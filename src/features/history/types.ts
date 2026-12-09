import type { ActivityType } from '@/types/activity';

export type Mood = 'happy' | 'neutral' | 'sad';

export type ViewMode = 'list' | 'grid';

export type Tag = { id: string; name: string };

// 列表只需要 Activity 的部分欄位
export type ActivitySummary = {
  id: string;
  type: ActivityType;
  startedAt: number;
  endedAt: number;
  distanceM: number | null;
  avgSpeedMps: number | null;
  // 未四捨五入，由後端計算（NFR-KCAL-01）
  kcal: number;
  isHidden: boolean;
  title: string;
  mood: Mood | null;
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

export type GetActivitiesParams = ActivityFilters & { sort: SortKey; cursor: string | null };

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

export type SegmentStatus = 'counted' | 'idle' | 'over_speed';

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
};

export type ActivityDetail = ActivitySummary & {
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

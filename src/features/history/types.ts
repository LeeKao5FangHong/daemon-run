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

export type SortKey = 'default' | 'startAsc' | 'kcalDesc' | 'kcalAsc' | 'speedDesc' | 'speedAsc';

export type Selection = {
  selectedIds: ReadonlySet<string>;
  onToggle: (id: string) => void;
};

export type ActivityFilters = {
  type: ActivityType | null;
  // 空陣列代表不篩選；多個標籤取任一符合
  tagIds: string[];
  includeHidden: boolean;
};

export type GetActivitiesParams = ActivityFilters & { sort: SortKey; cursor: string | null };

export type ActivityPage = {
  // 依要求的排序，最多 20 筆；沒有排序用數值的紀錄排最後
  items: ActivitySummary[];
  nextCursor: string | null;
};

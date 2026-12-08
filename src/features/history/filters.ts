import { fromParts, toParts } from '@/lib/taipeiTime';
import type { ActivityType } from '@/types/activity';

import type { ActivityFilters, Mood } from './types';

// 篩選畫面上的順序
export const FILTER_TYPES: ActivityType[] = ['walk', 'run', 'ride'];
export const FILTER_MOODS: Mood[] = ['happy', 'neutral', 'sad'];

export const NO_FILTERS: Omit<ActivityFilters, 'includeHidden'> = {
  keyword: '',
  types: [],
  tagIds: [],
  moods: [],
  minDistanceM: null,
  maxDistanceM: null,
  fromDay: null,
  toDay: null,
};

// 篩選面板裡的條件（不含關鍵字與「顯示已隱藏」）有沒有作用中
export function hasSheetFilters(filters: ActivityFilters): boolean {
  return (
    filters.types.length > 0 ||
    filters.moods.length > 0 ||
    filters.minDistanceM !== null ||
    filters.maxDistanceM !== null ||
    filters.fromDay !== null
  );
}

const pad = (value: number) => String(value).padStart(2, '0');

// 網址上的日期用 YYYY-MM-DD
export function dayToParam(day: number): string {
  const { year, month, day: date } = toParts(day);
  return `${year}-${pad(month)}-${pad(date)}`;
}

export function dayFromParam(value: string | null): number | null {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const [, year, month, day] = match.map(Number);
  const at = fromParts({ year, month, day, hour: 0, minute: 0 });
  return Number.isFinite(at) ? at : null;
}

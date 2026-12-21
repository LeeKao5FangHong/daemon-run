import { activityApi } from '@/features/history';
import type { ActivityFilters } from '@/features/history/types';

import { addDays, localToday, mondayOf, type HomeActivity } from './progress';

const NO_FILTERS: Omit<ActivityFilters, 'fromDay' | 'toDay'> = {
  keyword: '',
  types: [],
  tagIds: [],
  moods: [],
  includeHidden: false,
  minDistanceM: null,
  maxDistanceM: null,
};

/**
 * 本週（個人資料時區的週一到週日）未隱藏的紀錄（FR-HOME-02、05）。
 * 列表的日期條件以台灣時間換算，所以從本週一的前一天起讀，回來後再依紀錄的 localDate 過濾，
 * 涵蓋時區差；筆數超過一頁時讀完所有分頁。
 */
export async function loadWeekActivities(timeZone: string, now: number): Promise<HomeActivity[]> {
  const monday = mondayOf(localToday(now, timeZone));
  const sunday = addDays(monday, 6);
  const items: HomeActivity[] = [];
  let cursor: string | null = null;
  do {
    const page = await activityApi.getActivities({
      ...NO_FILTERS,
      fromDay: Date.parse(`${addDays(monday, -1)}T00:00:00+08:00`),
      toDay: null,
      sort: 'default',
      cursor,
    });
    for (const { localDate, startedAt, movingSec, mood } of page.items) {
      if (localDate >= monday && localDate <= sunday) {
        items.push({ localDate, startedAt, movingSec, mood });
      }
    }
    cursor = page.nextCursor;
  } while (cursor);
  return items;
}

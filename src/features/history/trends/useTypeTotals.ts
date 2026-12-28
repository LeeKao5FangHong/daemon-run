import { useQuery } from '@tanstack/react-query';

import { activityApi } from '../api';
import type { ActivityType } from '@/types/activity';

export type TypeTotals = {
  kcal: number;
  movingSec: number;
  activityCount: number;
  activeDays: number;
};

// 後端的期間總量沒有分運動類型，選單一類型時抓出期間內該類型的所有紀錄，在前端加總。
// 條件同期間總量：不含隱藏與已刪除（列表預設就是這樣）；一天多筆只算一天
async function loadTypeTotals(type: ActivityType, from: string, to: string): Promise<TypeTotals> {
  const day = (date: string) => Date.parse(`${date}T00:00:00+08:00`);
  const totals = { kcal: 0, movingSec: 0, activityCount: 0 };
  const days = new Set<string>();
  let cursor: string | null = null;
  do {
    const page: Awaited<ReturnType<typeof activityApi.getActivities>> =
      await activityApi.getActivities({
        keyword: '',
        types: [type],
        tagIds: [],
        moods: [],
        includeHidden: false,
        minDistanceM: null,
        maxDistanceM: null,
        fromDay: day(from),
        toDay: day(to),
        sort: 'default',
        cursor,
      });
    for (const item of page.items) {
      totals.kcal += item.kcal;
      totals.movingSec += item.movingSec;
      totals.activityCount += 1;
      days.add(item.localDate);
    }
    cursor = page.nextCursor;
  } while (cursor !== null);
  return { ...totals, activeDays: days.size };
}

type Range = { from: string; to: string };

/** 選單一運動類型時，本期與上期的熱量、時間、次數、天數；沒選類型或期間還沒載入時不查 */
export function useTypeTotals(
  type: ActivityType | undefined,
  current: Range | undefined,
  previous: Range | undefined,
) {
  const useRange = (range: Range | undefined) =>
    useQuery({
      queryKey: ['trends', 'type-totals', type, range?.from, range?.to],
      queryFn: () => loadTypeTotals(type!, range!.from, range!.to),
      enabled: type !== undefined && range !== undefined,
    });
  return { current: useRange(current), previous: useRange(previous) };
}

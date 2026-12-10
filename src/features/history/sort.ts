import type { SortKey } from './types';

export type SortBy = 'date' | 'distance' | 'kcal';

export const SORT_BY: readonly SortBy[] = ['date', 'distance', 'kcal'];

// 每個依據的降序與升序；日期由新到舊就是預設
export const SORT_OPTIONS: Record<SortBy, { desc: SortKey; asc: SortKey }> = {
  date: { desc: 'default', asc: 'startAsc' },
  distance: { desc: 'distanceDesc', asc: 'distanceAsc' },
  kcal: { desc: 'kcalDesc', asc: 'kcalAsc' },
};

export function splitSort(sort: SortKey): { by: SortBy; isAscending: boolean } {
  const by = SORT_BY.find((key) => Object.values(SORT_OPTIONS[key]).includes(sort)) ?? 'date';
  return { by, isAscending: SORT_OPTIONS[by].asc === sort };
}

export function parseSort(value: string | null): SortKey {
  // 無法辨識的值視為預設
  const keys = SORT_BY.flatMap((by) => Object.values(SORT_OPTIONS[by]));
  return keys.find((key) => key === value) ?? 'default';
}

import type { SortKey } from './types';

// 選單由上到下的順序
export const SORT_KEYS: readonly SortKey[] = [
  'default',
  'startAsc',
  'kcalDesc',
  'kcalAsc',
  'speedDesc',
  'speedAsc',
];

export function parseSort(value: string | null): SortKey {
  // 無法辨識的值視為預設
  return SORT_KEYS.find((key) => key === value) ?? 'default';
}

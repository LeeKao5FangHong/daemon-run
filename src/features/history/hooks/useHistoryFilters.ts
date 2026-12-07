import { useSearchParams } from 'react-router';

import { FILTER_MOODS, FILTER_TYPES, dayFromParam, dayToParam } from '../filters';
import { parseSort } from '../sort';
import type { ActivityFilters, SortKey, ViewMode } from '../types';

// 無法辨識的值直接忽略
function pick<T extends string>(values: string[], allowed: T[]): T[] {
  return allowed.filter((item) => values.includes(item));
}

function parseDistance(value: string | null): number | null {
  const km = value === null ? Number.NaN : Number(value);
  return Number.isFinite(km) && km >= 0 ? Math.round(km * 1000) : null;
}

// 篩選條件放在網址，從詳情返回時仍在
export function useHistoryFilters() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters: ActivityFilters = {
    keyword: searchParams.get('q') ?? '',
    types: pick(searchParams.getAll('type'), FILTER_TYPES),
    tagIds: searchParams.getAll('tag'),
    moods: pick(searchParams.getAll('mood'), FILTER_MOODS),
    minDistanceM: parseDistance(searchParams.get('dmin')),
    maxDistanceM: parseDistance(searchParams.get('dmax')),
    fromDay: dayFromParam(searchParams.get('from')),
    toDay: dayFromParam(searchParams.get('to')),
    includeHidden: searchParams.get('hidden') === '1',
  };

  // 沒有指定時是清單檢視（FR-HIST-10）
  const viewMode: ViewMode = searchParams.get('view') === 'grid' ? 'grid' : 'list';

  const sort = parseSort(searchParams.get('sort'));

  function setSort(next: SortKey) {
    const params = new URLSearchParams(searchParams);
    if (next === 'default') params.delete('sort');
    else params.set('sort', next);
    setSearchParams(params, { replace: true });
  }

  function toggleViewMode() {
    const params = new URLSearchParams(searchParams);
    if (viewMode === 'grid') params.delete('view');
    else params.set('view', 'grid');
    setSearchParams(params, { replace: true });
  }

  function setFilters(next: ActivityFilters) {
    const params = new URLSearchParams();
    if (next.keyword) params.set('q', next.keyword);
    next.types.forEach((type) => params.append('type', type));
    next.tagIds.forEach((id) => params.append('tag', id));
    next.moods.forEach((mood) => params.append('mood', mood));
    if (next.minDistanceM !== null) params.set('dmin', String(next.minDistanceM / 1000));
    if (next.maxDistanceM !== null) params.set('dmax', String(next.maxDistanceM / 1000));
    if (next.fromDay !== null) params.set('from', dayToParam(next.fromDay));
    if (next.toDay !== null) params.set('to', dayToParam(next.toDay));
    if (next.includeHidden) params.set('hidden', '1');
    // 清除或改變條件時保留目前的檢視與排序
    if (sort !== 'default') params.set('sort', sort);
    if (viewMode === 'grid') params.set('view', 'grid');
    setSearchParams(params, { replace: true });
  }

  return { filters, setFilters, sort, setSort, viewMode, toggleViewMode };
}

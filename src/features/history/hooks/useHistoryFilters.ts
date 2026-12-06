import { useSearchParams } from 'react-router';

import type { ActivityType } from '@/types/activity';

import { parseSort } from '../sort';
import type { ActivityFilters, SortKey, ViewMode } from '../types';

const TYPES: readonly string[] = ['walk', 'run', 'ride'] satisfies ActivityType[];

function parseType(value: string | null): ActivityType | null {
  // 無法辨識的值視為全部
  return value !== null && TYPES.includes(value) ? (value as ActivityType) : null;
}

// 篩選條件放在網址，從詳情返回時仍在
export function useHistoryFilters() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters: ActivityFilters = {
    type: parseType(searchParams.get('type')),
    tagIds: searchParams.getAll('tag'),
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
    if (next.type) params.set('type', next.type);
    next.tagIds.forEach((id) => params.append('tag', id));
    if (next.includeHidden) params.set('hidden', '1');
    // 清除或改變條件時保留目前的檢視與排序
    if (sort !== 'default') params.set('sort', sort);
    if (viewMode === 'grid') params.set('view', 'grid');
    setSearchParams(params, { replace: true });
  }

  return { filters, setFilters, sort, setSort, viewMode, toggleViewMode };
}

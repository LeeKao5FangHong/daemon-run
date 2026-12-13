import type { ActivityFilters, SortKey } from './types';

export const activityKeys = {
  all: ['activities'] as const,
  list: (filters: ActivityFilters, sort: SortKey, deleted = false) =>
    ['activities', 'list', filters, sort, deleted] as const,
  detail: (id: string) => ['activities', 'detail', id] as const,
  maxDistance: ['activities', 'maxDistance'] as const,
  tags: ['tags'] as const,
};

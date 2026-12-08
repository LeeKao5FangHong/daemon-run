import type { ActivityFilters, SortKey } from './types';

export const activityKeys = {
  all: ['activities'] as const,
  list: (filters: ActivityFilters, sort: SortKey) => ['activities', 'list', filters, sort] as const,
  tags: ['tags'] as const,
};

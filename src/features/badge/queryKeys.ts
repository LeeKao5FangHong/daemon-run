import type { GetBadgesParams } from './types';

export const badgeKeys = {
  all: ['badges'] as const,
  list: (params: GetBadgesParams) => ['badges', 'list', params] as const,
};

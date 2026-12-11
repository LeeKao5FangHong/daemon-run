import { useQuery } from '@tanstack/react-query';

import { trendKeys } from '../queryKeys';
import { trendsApi } from './api';

export function usePersonalRecords() {
  return useQuery({
    queryKey: trendKeys.personalRecords,
    queryFn: trendsApi.getPersonalRecords,
  });
}

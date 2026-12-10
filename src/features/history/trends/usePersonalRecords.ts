import { useQuery } from '@tanstack/react-query';

import { trendsApi } from './api';

export function usePersonalRecords() {
  return useQuery({
    queryKey: ['trends', 'personal-records'],
    queryFn: trendsApi.getPersonalRecords,
  });
}

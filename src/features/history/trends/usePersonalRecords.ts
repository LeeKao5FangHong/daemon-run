import { useQuery } from '@tanstack/react-query';

import { trendKeys } from '../queryKeys';
import { trendsApi } from './api';

export function usePersonalRecords() {
  return useQuery({
    queryKey: trendKeys.personalRecords,
    queryFn: trendsApi.getPersonalRecords,
    // 結算畫面剛打破紀錄，要拿最新的值，不用先前快取的
  });
}

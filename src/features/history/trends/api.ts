import type { Profile } from '@/types/api/account';
import type {
  PersonalRecordsResponse,
  TrendSummaryQuery,
  TrendSummaryResponse,
  WeeklyKcalQuery,
  WeeklyKcalResponse,
} from '@/types/api/trends';

import { httpTrendsApi } from './api.http';

export type TrendsApi = {
  // 只取顯示需要的欄位：日期邊界依時區、數值依單位（NFR-COM-10）
  getProfile(): Promise<Pick<Profile, 'timezone' | 'unitSystem'>>;
  getSummary(query: TrendSummaryQuery): Promise<TrendSummaryResponse>;
  getWeeklyKcal(query: WeeklyKcalQuery): Promise<WeeklyKcalResponse>;
  getPersonalRecords(): Promise<PersonalRecordsResponse>;
};

export const trendsApi: TrendsApi = httpTrendsApi;

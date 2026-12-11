import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { toLocalDate } from '@/lib/timezone';

import { trendKeys } from '../queryKeys';
import { trendsApi } from './api';
import { addDays, anchorFor, type Period } from './dates';

// 長條圖顯示的週數。規格沒有指定，暫定 8
const CHART_WEEKS = 8;

export function useTrends(period: Period, offset: number) {
  const profile = useQuery({ queryKey: trendKeys.profile, queryFn: trendsApi.getProfile });
  // 進頁面時的時間；停在頁面上跨日不重算
  const [now] = useState(() => Date.now());
  const today = profile.data ? toLocalDate(now, profile.data.timezone) : '';
  const anchorDate = today && anchorFor(today, period, offset);

  const summary = useQuery({
    queryKey: trendKeys.summary(period, anchorDate),
    queryFn: () => trendsApi.getSummary({ period, anchorDate }),
    enabled: anchorDate !== '',
  });

  // 圖表到選取期間的最後一天，但不超過今天
  const periodEnd = summary.data?.current.to;
  const to = periodEnd && (periodEnd < today ? periodEnd : today);
  const weekly = useQuery({
    queryKey: trendKeys.weekly(to),
    queryFn: () => trendsApi.getWeeklyKcal({ from: addDays(to!, -7 * (CHART_WEEKS - 1)), to: to! }),
    enabled: to !== undefined,
  });

  return { profile, summary, weekly };
}

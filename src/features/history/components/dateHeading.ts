import { formatDate } from '@/lib/formatActivity';
import { zhTW } from '@/locales/zh-TW';

import type { ActivitySummary } from '../types';

const DAY_MS = 24 * 60 * 60 * 1000;

// 日期分區的標題：今天、昨天，其他顯示日期
export function dateHeading(at: number, now: number): string {
  const date = formatDate(at);
  if (date === formatDate(now)) return zhTW.history.today;
  if (date === formatDate(now - DAY_MS)) return zhTW.history.yesterday;
  return date;
}

// 這筆是某一天的第一筆時回傳標題，否則回傳 null
export function headingBefore(
  activities: ActivitySummary[],
  index: number,
  now: number,
): string | null {
  const heading = dateHeading(activities[index].startedAt, now);
  if (index === 0) return heading;
  return heading === dateHeading(activities[index - 1].startedAt, now) ? null : heading;
}

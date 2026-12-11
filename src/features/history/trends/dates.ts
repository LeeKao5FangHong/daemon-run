import type { TrendSummaryQuery } from '@/types/api/trends';

export type Period = TrendSummaryQuery['period'];

// 輸入與輸出都是 YYYY-MM-DD 當地日期；用 UTC 運算，不受瀏覽器時區影響
const toDate = (date: string) => new Date(`${date}T00:00:00Z`);
const toText = (date: Date) => date.toISOString().slice(0, 10);

export function addDays(date: string, days: number): string {
  const next = toDate(date);
  next.setUTCDate(next.getUTCDate() + days);
  return toText(next);
}

// offset 0 是本期，-1 是上一期。月、年落在該期的 1 日，避免 31 日跳月
export function anchorFor(today: string, period: Period, offset: number): string {
  if (offset === 0) return today;
  if (period === 'week') return addDays(today, offset * 7);
  const date = toDate(today);
  if (period === 'year') return toText(new Date(Date.UTC(date.getUTCFullYear() + offset, 0, 1)));
  return toText(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1)));
}

/** YYYY-MM-DD → MM/DD */
export const shortDate = (date: string) => date.slice(5).replace('-', '/');

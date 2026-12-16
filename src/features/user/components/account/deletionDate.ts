import { toLocalDate } from '@/lib/timezone';

// 刪除日期依使用者時區顯示「M 月 D 日」（AC-ACC-03）
export function toMonthDay(epochMs: number, timeZone: string): [month: number, day: number] {
  const [, month, day] = toLocalDate(epochMs, timeZone).split('-').map(Number);
  return [month, day];
}

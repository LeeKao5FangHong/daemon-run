// 每週摘要的文字（notification.md「每週摘要」）：App 內通知與信件共用。
// 內容：運動次數、熱量、運動時間、當週新個人紀錄、持續運動週數；不顯示距離與努力值。
import type { BrokenRecord } from './personalRecords.ts';

export interface WeeklySummaryData {
  /** 上週一，使用者時區的 YYYY-MM-DD */
  weekStart: string;
  /** 上週日 */
  weekEnd: string;
  activityCount: number;
  kcal: number;
  movingSec: number;
  /** 上週打破、目前仍保持的個人紀錄 */
  newRecords: BrokenRecord[];
  streakWeeks: number;
}

export const RECORD_LABELS: Record<BrokenRecord, string> = {
  longestDistance: '最長距離',
  longestDuration: '最長時間',
  largestAscent: '最大爬升',
  fastest5kRun: '最快 5 公里（跑步）',
  longestStreak: '最長持續週數',
};

/** 運動時間，例如 2 小時 30 分、45 分 */
export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} 分`;
  return rest === 0 ? `${hours} 小時` : `${hours} 小時 ${rest} 分`;
}

const monthDay = (date: string) => `${date.slice(5, 7)}/${date.slice(8, 10)}`;

export interface WeeklySummaryLines {
  /** 例如 12/07–12/13 */
  range: string;
  /** 例如 上週運動 3 次・900 大卡・2 小時 30 分 */
  headline: string;
  details: string[];
}

export function weeklySummaryLines(data: WeeklySummaryData): WeeklySummaryLines {
  const details: string[] = [];
  if (data.newRecords.length > 0) {
    details.push(
      `新個人紀錄：${data.newRecords.map((record) => RECORD_LABELS[record]).join('、')}`,
    );
  }
  if (data.streakWeeks > 0) details.push(`已連續運動 ${data.streakWeeks} 週，繼續保持！`);
  return {
    range: `${monthDay(data.weekStart)}–${monthDay(data.weekEnd)}`,
    headline: `上週運動 ${data.activityCount} 次・${Math.round(data.kcal)} 大卡・${formatDuration(data.movingSec)}`,
    details,
  };
}

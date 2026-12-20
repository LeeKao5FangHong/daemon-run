// 每週摘要的文字（#40；05-notification/notification.md「每週摘要」、FR-NOTI-06、07）。
// 信件版面照 Penpot「#27 通知」27-04d／D04d；App 內通知與通知信共用這裡的文字。
import type { ActivityType } from '../../../../src/types/enums.ts';

export interface WeeklyTotals {
  count: number;
  distanceM: number;
  movingSec: number;
  /** 跑步（有距離的）的移動時間與距離，算平均配速用 */
  runMovingSec: number;
  runDistanceM: number;
}

export type WeeklyRecordKind =
  'longestDistance' | 'longestDuration' | 'largestAscent' | 'fastest5kRun';

export interface WeeklyRecord {
  kind: WeeklyRecordKind;
  /** 公尺、秒，或 5 公里的秒數 */
  value: number;
  /** YYYY-MM-DD（使用者時區） */
  localDate: string;
  activityType: ActivityType;
}

/** public.weekly_summary_stats 的結果 */
export interface WeeklySummaryStats {
  /** 摘要那一週的週一，YYYY-MM-DD */
  weekStart: string;
  week: WeeklyTotals;
  previous: WeeklyTotals;
  records: WeeklyRecord[];
  /** 到這週為止連續達成每週目標的週數；這週沒達成為 0 */
  streakWeeks: number;
  /** 這週的每週目標天數 */
  weeklyGoal: number;
}

export interface WeeklySummaryStat {
  label: string;
  value: string;
  unit: string;
}

export interface WeeklySummaryHighlight {
  tag: string;
  /** 標籤底色：新個人紀錄用萊姆綠，連續運動用天空藍（照設計稿） */
  tone: 'lime' | 'sky';
  text: string;
}

export interface WeeklySummaryContent {
  subject: string;
  preview: string;
  heading: string;
  /** 11/30（一）– 12/6（日）（照設計稿，全形括號後不空格） */
  range: string;
  /** 問候與總結，每個元素一行 */
  intro: string[];
  stats: WeeklySummaryStat[];
  highlights: WeeklySummaryHighlight[];
  action: { label: string; path: string };
  inApp: { title: string; body: string; link: string };
}

/** 連續達成每週目標幾週以上才列為亮點；只有 1 週時「已連續 1 週」意義不大 */
export const STREAK_HIGHLIGHT_MIN_WEEKS = 2;

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
const ACTIVITY_NAMES: Record<ActivityType, string> = { walk: '健走', run: '跑步', ride: '自行車' };

/** YYYY-MM-DD 加上天數，回傳 UTC 的 Date（只用日期部分） */
function dateOf(localDate: string, addDays = 0): Date {
  const date = new Date(`${localDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + addDays);
  return date;
}

const monthDay = (date: Date) => `${date.getUTCMonth() + 1}/${date.getUTCDate()}`;
const withWeekday = (date: Date) => `${monthDay(date)}（${WEEKDAYS[date.getUTCDay()]}）`;

export const formatKm = (meters: number) => (meters / 1000).toFixed(1);

/** 1 小時 20 分、45 分（與趨勢頁的個人紀錄相同） */
function formatDuration(sec: number): string {
  const minutes = Math.round(sec / 60);
  return minutes < 60 ? `${minutes} 分` : `${Math.floor(minutes / 60)} 小時 ${minutes % 60} 分`;
}

/** 5 公里的秒數 → 28:20 */
function formatRaceTime(sec: number): string {
  const rounded = Math.round(sec);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = String(rounded % 60).padStart(2, '0');
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`
    : `${minutes}:${seconds}`;
}

function timeStat(movingSec: number): WeeklySummaryStat {
  return movingSec < 3600
    ? { label: '運動時間', value: String(Math.round(movingSec / 60)), unit: '分鐘' }
    : { label: '運動時間', value: (movingSec / 3600).toFixed(1), unit: '小時' };
}

function recordText({ kind, value, localDate, activityType }: WeeklyRecord): string {
  const when = `${monthDay(dateOf(localDate))} ${ACTIVITY_NAMES[activityType]}`;
  switch (kind) {
    case 'longestDistance':
      return `最長距離 ${formatKm(value)} 公里（${when}）`;
    case 'longestDuration':
      return `最長時間 ${formatDuration(value)}（${when}）`;
    case 'largestAscent':
      return `最大爬升 ${Math.round(value)} 公尺（${when}）`;
    case 'fastest5kRun':
      return `最快 5 公里 ${formatRaceTime(value)}（${monthDay(dateOf(localDate))} 跑步）`;
  }
}

/** 每公里配速（秒）；沒有跑步距離時為 null */
function paceOf(totals: WeeklyTotals): number | null {
  return totals.runDistanceM > 0 ? (totals.runMovingSec / totals.runDistanceM) * 1000 : null;
}

/**
 * 和前一週比，只寫進步的部分（使用者 2026-12-20 決定；通知用語正面、不譴責沒運動）：
 * 距離多 0.1 公里以上、跑步配速快 1 秒以上才寫。前一週沒運動時不比較。
 */
export function comparisonOf(week: WeeklyTotals, previous: WeeklyTotals): string[] {
  if (previous.count === 0) return [];
  const parts: string[] = [];
  const moreMeters = week.distanceM - previous.distanceM;
  if (moreMeters >= 100) parts.push(`比前一週多走了 ${formatKm(moreMeters)} 公里`);
  const now = paceOf(week);
  const before = paceOf(previous);
  if (now !== null && before !== null) {
    const faster = Math.round(before - now);
    if (faster >= 1) {
      parts.push(
        parts.length > 0 ? `跑步配速也快了 ${faster} 秒` : `跑步配速比前一週快了 ${faster} 秒`,
      );
    }
  }
  return parts;
}

export function weeklySummaryContent(
  stats: WeeklySummaryStats,
  { nickname }: { nickname?: string } = {},
): WeeklySummaryContent {
  const { week, previous, records, streakWeeks, weeklyGoal } = stats;
  const start = dateOf(stats.weekStart);
  const end = dateOf(stats.weekStart, 6);
  const range = `${withWeekday(start)}– ${withWeekday(end)}`;
  const comparison = comparisonOf(week, previous);
  const sentence = [`上週你運動了 ${week.count} 次`, ...comparison, '做得很好！'].join('，');
  const time = timeStat(week.movingSec);
  const distance = formatKm(week.distanceM);

  const highlights: WeeklySummaryHighlight[] = records.map((record) => ({
    tag: '新個人紀錄',
    tone: 'lime',
    text: recordText(record),
  }));
  if (streakWeeks >= STREAK_HIGHLIGHT_MIN_WEEKS) {
    highlights.push({
      tag: '連續運動',
      tone: 'sky',
      text: `已連續 ${streakWeeks} 週達成每週 ${weeklyGoal} 天目標`,
    });
  }

  const totals = `運動 ${week.count} 次、${distance} 公里、${time.value} ${time.unit}`;
  return {
    subject: `上週運動摘要：${totals}`,
    preview: sentence,
    heading: '上週運動摘要',
    range,
    intro: [nickname ? `嗨，${nickname}：` : '嗨：', sentence],
    stats: [
      { label: '運動次數', value: String(week.count), unit: '次' },
      { label: '總距離', value: distance, unit: '公里' },
      time,
    ],
    highlights,
    action: { label: '查看完整趨勢', path: '/trends' },
    inApp: {
      title: '上週運動摘要',
      body: `${monthDay(start)}–${monthDay(end)} ${totals}。${comparison.length > 0 ? `${comparison.join('，')}！` : '做得很好！'}`,
      link: '/trends',
    },
  };
}

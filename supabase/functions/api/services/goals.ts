// 每日、每週目標的生效值與待生效值（FR-PROF-06..08）。生效日由資料庫觸發器在儲存時決定
// （20261223040000_goal_changes_next_period.sql），這裡只依今天找出目前生效與還沒生效的那一筆。
import type { Profile } from '../../../../src/types/api/account.ts';

export interface GoalChangeRows {
  daily: { minutes: number | null; effectiveFrom: string }[];
  weekly: { count: number; effectiveFrom: string }[];
}

type Goals = Pick<
  Profile,
  | 'dailyGoalMinutes'
  | 'weeklyGoalCount'
  | 'pendingDailyGoal'
  | 'pendingWeeklyGoal'
  | 'isFirstDailyGoal'
  | 'isFirstWeeklyGoal'
>;

/** YYYY-MM-DD 所在週的週一 */
function mondayOf(date: string): string {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day.toISOString().slice(0, 10);
}

/** 生效日不晚於 date 的最後一筆，與生效日在 date 之後的最後一筆 */
function split<T extends { effectiveFrom: string }>(rows: T[], date: string) {
  const sorted = rows.toSorted((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
  return {
    current: sorted.findLast((row) => row.effectiveFrom <= date),
    pending: sorted.findLast((row) => row.effectiveFrom > date),
  };
}

/** today 為使用者時區的今天（YYYY-MM-DD） */
export function resolveGoals(changes: GoalChangeRows, today: string): Goals {
  const daily = split(changes.daily, today);
  const weekly = split(changes.weekly, mondayOf(today));
  const dailyGoalMinutes = daily.current?.minutes ?? null;
  // 沒有任何一筆時為預設 1
  const weeklyGoalCount = weekly.current?.count ?? 1;
  return {
    dailyGoalMinutes,
    weeklyGoalCount,
    // 待生效的值和目前一樣（改了又改回來）就不算待生效
    pendingDailyGoal:
      daily.pending && daily.pending.minutes !== dailyGoalMinutes
        ? { minutes: daily.pending.minutes, effectiveFrom: daily.pending.effectiveFrom }
        : null,
    pendingWeeklyGoal:
      weekly.pending && weekly.pending.count !== weeklyGoalCount
        ? { count: weekly.pending.count, effectiveFrom: weekly.pending.effectiveFrom }
        : null,
    // 變更紀錄一筆都沒有：下一次設定是第一次，立即（當週）生效
    isFirstDailyGoal: changes.daily.length === 0,
    isFirstWeeklyGoal: changes.weekly.length === 0,
  };
}

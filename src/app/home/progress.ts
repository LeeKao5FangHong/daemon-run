// 首頁的今日運動與本週運動進度（FR-HOME-02、03、05）。日期用紀錄的當地日期（localDate），
// 「今天」與「本週」依個人資料的時區（NFR-COM-10）。隱藏與已刪除的紀錄由後端排除。
import type { Mood } from '@/types/enums';

const DAY_MS = 86_400_000;

export type HomeActivity = {
  // 紀錄時區的當地日期（YYYY-MM-DD）
  localDate: string;
  startedAt: number;
  movingSec: number;
  mood: Mood | null;
};

export type AchievedDay = { date: string; mood?: Mood };

/** 某個時間點在 timeZone 的日期（YYYY-MM-DD） */
export function localToday(now: number, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date(now));
}

/** YYYY-MM-DD 往後 days 天 */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** YYYY-MM-DD 所在週（週一到週日）的週一 */
export function mondayOf(date: string): string {
  const weekday = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
  return addDays(date, -weekday);
}

/**
 * 今天的運動分鐘與達成百分比，都無條件捨去，未達標時不會顯示 100%。
 * 沒有每日目標（goalMinutes 為 null）時百分比為 null
 */
export function getTodayProgress(
  activities: HomeActivity[],
  goalMinutes: number | null,
  today: string,
) {
  const minutes =
    activities
      .filter((activity) => activity.localDate === today)
      .reduce((sum, activity) => sum + activity.movingSec, 0) / 60;
  return {
    done: Math.floor(minutes),
    percent: goalMinutes === null ? null : Math.floor((minutes / goalMinutes) * 100),
  };
}

/** 本週有紀錄的日子（有一筆就算達成，FR-HOME-05），依日期先後；心情取當天最後一筆有心情的紀錄 */
export function getWeekProgress(activities: HomeActivity[], today: string): AchievedDay[] {
  const first = mondayOf(today);
  const last = addDays(first, 6);
  const days = new Map<string, HomeActivity[]>();
  for (const activity of activities) {
    if (activity.localDate < first || activity.localDate > last) continue;
    days.set(activity.localDate, [...(days.get(activity.localDate) ?? []), activity]);
  }
  return [...days]
    .toSorted(([a], [b]) => a.localeCompare(b))
    .map(([date, list]) => ({
      date,
      mood:
        list.toSorted((a, b) => a.startedAt - b.startedAt).findLast((activity) => activity.mood)
          ?.mood ?? undefined,
    }));
}

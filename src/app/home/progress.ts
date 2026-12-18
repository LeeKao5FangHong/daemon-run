import { toParts } from '@/lib/taipeiTime';

// 時區固定台灣；個人資料的時區偏好接上後端後再帶入
const DAY_MS = 86_400_000;

export type Mood = 'happy' | 'ok' | 'sad';

export type DailyGoal = {
  type: 'distance' | 'calories' | 'minutes';
  // 距離為公里、熱量為大卡、時間為分鐘
  target: number;
};

export type HomeActivity = {
  startedAt: number;
  movingSec: number;
  distanceM: number;
  kcal: number;
  mood?: Mood;
  hidden?: boolean;
  deleted?: boolean;
};

export type AchievedDay = { date: string; mood?: Mood };

function total(activities: HomeActivity[], type: DailyGoal['type']): number {
  const sum = (pick: (activity: HomeActivity) => number) =>
    activities.reduce((value, activity) => value + pick(activity), 0);
  if (type === 'distance') return sum((activity) => activity.distanceM) / 1000;
  if (type === 'calories') return sum((activity) => activity.kcal);
  return sum((activity) => activity.movingSec) / 60;
}

function groupByDate(activities: HomeActivity[]): Map<string, HomeActivity[]> {
  const days = new Map<string, HomeActivity[]>();
  const counted = activities
    .filter((activity) => !activity.hidden && !activity.deleted)
    .toSorted((a, b) => a.startedAt - b.startedAt);
  for (const activity of counted) {
    const date = toLocalDate(activity.startedAt);
    days.set(date, [...(days.get(date) ?? []), activity]);
  }
  return days;
}

export function getTodayProgress(activities: HomeActivity[], goal: DailyGoal, now: number) {
  const today = groupByDate(activities).get(toLocalDate(now)) ?? [];
  const done = total(today, goal.type);
  // 無條件捨去，未達標時不會顯示 100%
  return { done, percent: Math.floor((done / goal.target) * 100) };
}

const toDate = (epochMs: number) => new Date(epochMs).toISOString().slice(0, 10);

// 台灣時間的日期 YYYY-MM-DD
function toLocalDate(at: number) {
  const { year, month, day } = toParts(at);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** 本週（週一到週日）達成每日目標的日子，依日期先後；沒有每日目標時，有紀錄的日子都算 */
export function getWeekProgress(
  activities: HomeActivity[],
  goal: DailyGoal | null,
  now: number,
): AchievedDay[] {
  const today = toLocalDate(now);
  const weekday = (new Date(today).getUTCDay() + 6) % 7;
  const monday = Date.parse(today) - weekday * DAY_MS;
  const first = toDate(monday);
  const last = toDate(monday + 6 * DAY_MS);

  return [...groupByDate(activities)]
    .filter(
      ([date, list]) =>
        date >= first && date <= last && (!goal || total(list, goal.type) >= goal.target),
    )
    .map(([date, list]) => ({
      date,
      mood: list.findLast((activity) => activity.mood)?.mood,
    }));
}

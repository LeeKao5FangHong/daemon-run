import { activityApi, type ActivitySummary } from '@/features/history';
import { startOfDay } from '@/lib/taipeiTime';
import { weekStartOf } from '@/lib/week';

import type { DailyGoal, HomeActivity, Mood } from './progress';

export type HomeData = {
  nickname: string;
  dailyGoal: DailyGoal;
  activities: HomeActivity[];
};

const DAY_MS = 86_400_000;

function sample(startedAt: number, minutes: number, mood?: Mood): HomeActivity {
  return {
    startedAt,
    movingSec: minutes * 60,
    distanceM: minutes * 100,
    kcal: minutes * 7,
    mood,
  };
}

// 範例資料；後端串接時改為呼叫 /api/v1
export function loadSampleHome(): Promise<HomeData> {
  const now = Date.now();
  // 台灣時間今天是星期幾（週一為 0）
  const weekday = (new Date(now + 8 * 3_600_000).getUTCDay() + 6) % 7;
  // 本週今天以前的最近三天當達成日；週一沒有更早的日子，就沒有達成日。不放在未來的日子
  const [first, second, third] = [1, 2, 3]
    .filter((back) => back <= weekday)
    .map((back) => now - back * DAY_MS);

  return Promise.resolve({
    nickname: 'Esther',
    dailyGoal: { type: 'minutes', target: 30 },
    activities: [
      sample(now, 21),
      ...(first === undefined ? [] : [sample(first, 35, 'happy')]),
      ...(second === undefined ? [] : [sample(second, 40)]),
      ...(third === undefined ? [] : [sample(third, 32, 'ok')]),
    ],
  });
}

const toHomeActivity = (item: ActivitySummary): HomeActivity => ({
  startedAt: item.startedAt,
  movingSec: Math.round((item.endedAt - item.startedAt) / 1000),
  distanceM: item.distanceM ?? 0,
  kcal: item.kcal,
  mood: item.mood === 'neutral' ? 'ok' : (item.mood ?? undefined),
});

// 本週（週一起）的真實紀錄，和運動紀錄列表同一份（不含隱藏與刪除）。
// 每日目標由個人資料決定，這裡的 dailyGoal 只是沒設定時的預設
export async function loadHome(): Promise<HomeData> {
  const now = Date.now();
  const fromDay = Date.parse(`${weekStartOf(now)}T00:00:00+08:00`);
  const activities: HomeActivity[] = [];
  let cursor: string | null = null;
  do {
    const page: Awaited<ReturnType<typeof activityApi.getActivities>> =
      await activityApi.getActivities({
        keyword: '',
        types: [],
        tagIds: [],
        moods: [],
        includeHidden: false,
        minDistanceM: null,
        maxDistanceM: null,
        fromDay,
        toDay: startOfDay(now),
        sort: 'default',
        cursor,
      });
    activities.push(...page.items.map(toHomeActivity));
    cursor = page.nextCursor;
  } while (cursor !== null);
  return { nickname: '', dailyGoal: { type: 'minutes', target: 30 }, activities };
}

import type { DailyGoal, HomeActivity, Mood } from './progress';

export type HomeData = {
  nickname: string;
  dailyGoal: DailyGoal;
  weeklyGoalCount: number;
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
  // 取本週今天以外的三天當達成日，任何一天開啟都看得到心情與打勾（可能落在未來，僅供預覽）
  const [first, second, third] = [0, 1, 2, 3]
    .filter((day) => day !== weekday)
    .map((day) => now + (day - weekday) * DAY_MS);

  return Promise.resolve({
    nickname: 'Esther',
    dailyGoal: { type: 'minutes', target: 30 },
    weeklyGoalCount: 5,
    activities: [
      sample(now, 21),
      sample(first!, 35, 'happy'),
      sample(second!, 40),
      sample(third!, 32, 'ok'),
    ],
  });
}

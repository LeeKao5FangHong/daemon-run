import { useQuery } from '@tanstack/react-query';

import { TargetIcon } from '@/components/icons/TargetIcon';
import { activityApi } from '@/features/history';
import { useProfile } from '@/features/user';
import { startOfDay } from '@/lib/taipeiTime';
import { zhTW } from '@/locales/zh-TW';

const copy = zhTW.workout;

// 當天已存的紀錄（不含正在看的這筆）累積分鐘數；用開始時間排除這筆，不管它存好了沒都不會重複算
async function loadOtherMinutes(startedAt: number): Promise<number> {
  const day = startOfDay(startedAt);
  let totalSec = 0;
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
        fromDay: day,
        toDay: day,
        sort: 'default',
        cursor,
      });
    for (const item of page.items) {
      if (item.startedAt !== startedAt) totalSec += (item.endedAt - item.startedAt) / 1000;
    }
    cursor = page.nextCursor;
  } while (cursor !== null);
  return totalSec / 60;
}

type GoalProgressCardProps = {
  startedAt: number;
  durationSec: number;
  className?: string;
};

// 完成冒險畫面的「運動目標達成進度」：今日累積（含這次）對每日運動目標。沒設定每日目標就不顯示
export function GoalProgressCard({ startedAt, durationSec, className }: GoalProgressCardProps) {
  const { profile } = useProfile();
  // 個人資料的每日目標就是今天生效的值；待生效的修改明天才算（FR-PROF-08）
  const target = profile?.dailyGoalMinutes ?? null;
  const { data: otherMinutes } = useQuery({
    queryKey: ['workout-result', 'day-minutes', startedAt],
    queryFn: () => loadOtherMinutes(startedAt),
  });
  if (!target || otherMinutes === undefined) return null;
  // 這次之前今天就已達標：目標獎勵早已領過，不再顯示目標卡片；這次才達標則顯示 100%
  if (Math.floor(otherMinutes) >= target) return null;

  // 無條件捨去，未達標時不會顯示成目標值
  const done = Math.floor(otherMinutes + durationSec / 60);
  const percent = Math.min(Math.floor((done / target) * 100), 100);
  return (
    <section className={className}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-button">
          <TargetIcon className="size-5" />
          {copy.goalProgressTitle}
        </h2>
        <span className="rounded-full bg-lime px-3 text-button">{percent}%</span>
      </div>
      <p className="pt-3 text-stat">
        {percent >= 100
          ? copy.goalProgressAchieved(done, target)
          : copy.goalProgressValue(done, target)}
      </p>
      <progress
        aria-label={copy.goalProgressTitle}
        max={100}
        value={percent}
        className="mt-2 block h-3 w-full appearance-none overflow-hidden rounded-full [&::-moz-progress-bar]:bg-green [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-green"
      />
      {percent >= 100 && (
        <p className="mt-2 text-right text-small font-bold">{copy.goalProgressDone}</p>
      )}
    </section>
  );
}

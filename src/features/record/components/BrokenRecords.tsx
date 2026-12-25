import { TrophyIcon } from '@/components/icons/TrophyIcon';
import { usePersonalRecords } from '@/features/history';
import { useUnits } from '@/features/user';
import { formatDistanceKm } from '@/lib/formatActivity';
import { zhTW } from '@/locales/zh-TW';
import type { BrokenRecord, PreviousRecords } from '@/types/api/activities';
import type { UnitSystem } from '@/types/enums';

import { formatDuration } from './resultFormat';

const NAMES: Record<BrokenRecord, string> = {
  longestDistance: zhTW.trends.recordNames.distance,
  longestDuration: zhTW.trends.recordNames.duration,
  largestAscent: zhTW.trends.recordNames.ascent,
  fastest5kRun: zhTW.trends.recordNames.fastest5k,
  longestStreak: zhTW.trends.recordNames.streak,
};

const FEET_PER_METER = 3.28084;

// 數值換成畫面上的文字：新舊兩個數字用同一套格式
function format(record: BrokenRecord, value: number | undefined, unitSystem: UnitSystem) {
  if (value === undefined) return null;
  switch (record) {
    case 'longestDistance': {
      const km = formatDistanceKm(value);
      return km ? `${km} km` : null;
    }
    case 'longestDuration':
      return formatDuration(Math.round(value));
    case 'largestAscent':
      return unitSystem === 'imperial'
        ? `${Math.round(value * FEET_PER_METER)} ft`
        : `${Math.round(value)} m`;
    case 'fastest5kRun':
      return `${Math.floor(value / 60)}:${String(Math.round(value % 60)).padStart(2, '0')}`;
    case 'longestStreak':
      return zhTW.trends.weeks(value);
  }
}

// 這筆紀錄打破的個人紀錄（FR-TRD-05）。沒有打破就不顯示；第一筆紀錄不提示由後端判斷，回應裡不會有。
// 每一列：項目名稱｜舊數值（淺字）｜新數值
export function BrokenRecords({
  records,
  previousRecords = {},
  distanceM,
  durationSec,
  className,
}: {
  records: BrokenRecord[];
  // 打破之前的舊數值；沒有就不顯示中間那欄
  previousRecords?: PreviousRecords;
  // 這次的距離與時間：最長距離、最長時間的新數值就是這次的值
  distanceM: number | null;
  durationSec: number;
  className: string;
}) {
  // 剛打破的最大爬升、最快 5 公里、持續週數，現在的個人紀錄就是這次的值
  const personal = usePersonalRecords().data;
  const { unitSystem } = useUnits();
  if (records.length === 0) return null;
  const current: Record<BrokenRecord, number | undefined> = {
    longestDistance: distanceM ?? undefined,
    longestDuration: durationSec,
    largestAscent: personal?.largestAscent?.value,
    fastest5kRun: personal?.fastest5kRun?.value,
    longestStreak: personal?.longestStreakWeeks,
  };

  return (
    <section className={className}>
      <h2 className="flex items-center gap-2 text-button">
        <TrophyIcon className="size-6 [--trophy-fill:var(--color-yellow)]" />
        {zhTW.workout.brokenRecordsTitle}
      </h2>
      <ul className="mt-2 flex flex-col gap-1">
        {records.map((record) => (
          <li
            key={record}
            className="grid grid-cols-[1fr_4.5rem_4.75rem] items-center gap-1 text-body whitespace-nowrap"
          >
            <span>{NAMES[record]}</span>
            <span className="text-center text-muted tabular-nums">
              {format(record, previousRecords[record], unitSystem)}
            </span>
            <span className="text-right font-bold tabular-nums">
              {format(record, current[record], unitSystem)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

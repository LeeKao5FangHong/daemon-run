import { TrophyIcon } from '@/components/icons/TrophyIcon';
import { zhTW } from '@/locales/zh-TW';
import type { BrokenRecord } from '@/types/api/activities';

const NAMES: Record<BrokenRecord, string> = {
  longestDistance: zhTW.trends.recordNames.distance,
  longestDuration: zhTW.trends.recordNames.duration,
  largestAscent: zhTW.trends.recordNames.ascent,
  fastest5kRun: zhTW.trends.recordNames.fastest5k,
};

// 這筆紀錄打破的個人紀錄（FR-TRD-05）。沒有打破就不顯示；第一筆紀錄不提示由後端判斷，回應裡不會有
export function BrokenRecords({
  records,
  className,
}: {
  records: BrokenRecord[];
  className: string;
}) {
  if (records.length === 0) return null;

  return (
    <section className={className}>
      <h2 className="flex items-center gap-2 text-button">
        <TrophyIcon className="size-6" />
        {zhTW.workout.brokenRecordsTitle}
      </h2>
      <ul className="mt-2 flex flex-col gap-1">
        {records.map((record) => (
          <li key={record} className="text-body">
            {NAMES[record]}
          </li>
        ))}
      </ul>
    </section>
  );
}

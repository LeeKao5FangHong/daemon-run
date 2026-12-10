import { useId } from 'react';

import { TrophyIcon } from '@/components/icons/TrophyIcon';
import { formatDistance } from '@/lib/units';
import { zhTW } from '@/locales/zh-TW';
import type { PersonalRecordsResponse } from '@/types/api/trends';
import type { UnitSystem } from '@/types/enums';

const text = zhTW.trends;
const FEET_PER_METER = 3.28084;

type PersonalRecordListProps = {
  records: PersonalRecordsResponse;
  unitSystem: UnitSystem;
};

export function PersonalRecordList({ records, unitSystem }: PersonalRecordListProps) {
  const titleId = useId();
  const distance = formatDistance(records.longestDistance?.value, unitSystem);
  const ascent = records.largestAscent?.value;
  const fastest = records.fastest5kRun?.value;
  const rows = [
    [text.recordNames.distance, distance && `${distance.value} ${distance.unit}`],
    [
      text.recordNames.duration,
      records.longestDuration && text.duration(records.longestDuration.value),
    ],
    [
      text.recordNames.ascent,
      ascent !== undefined &&
        (unitSystem === 'imperial'
          ? `${Math.round(ascent * FEET_PER_METER)} ft`
          : `${Math.round(ascent)} m`),
    ],
    [
      text.recordNames.fastest5k,
      fastest !== undefined &&
        `${Math.floor(fastest / 60)}:${String(Math.round(fastest % 60)).padStart(2, '0')}`,
    ],
    [text.recordNames.streak, text.weeks(records.longestStreakWeeks)],
  ] as const;

  return (
    <section aria-labelledby={titleId} className="rounded-card bg-surface p-4 shadow-card">
      <h2 id={titleId} className="flex items-center gap-2 text-body font-bold">
        <TrophyIcon />
        {text.records}
      </h2>
      <dl>
        {rows.map(([name, value]) => (
          <div
            key={name}
            className="flex items-center justify-between gap-3 border-line py-2 not-last:border-b-2"
          >
            <dt className="text-body">{name}</dt>
            <dd className="text-title">{value || '—'}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

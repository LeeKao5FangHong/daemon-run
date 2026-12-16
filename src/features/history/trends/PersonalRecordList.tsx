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

  // 窄畫面是一張卡片；放得下兩張手機寬（393 px 螢幕的卡片寬 345 px）的卡片時分成左 3 項、右 2 項
  const renderCard = (cardRows: readonly (typeof rows)[number][], className: string) => (
    <dl
      className={`px-4 @min-[702px]:rounded-card @min-[702px]:bg-surface night:@min-[702px]:bg-surface-hover @min-[702px]:py-2 @min-[702px]:shadow-card ${className}`}
    >
      {cardRows.map(([name, value]) => (
        <div
          key={name}
          className="flex items-center justify-between gap-3 border-line py-2 not-last:border-b-2"
        >
          <dt className="text-body">{name}</dt>
          <dd className="text-title">{value || '—'}</dd>
        </div>
      ))}
    </dl>
  );

  return (
    <section aria-labelledby={titleId} className="@container flex flex-col gap-2">
      <h2 id={titleId} className="flex items-center gap-2 text-body font-bold">
        <TrophyIcon />
        {text.records}
      </h2>
      <div className="rounded-card bg-surface shadow-card night:bg-surface-hover @min-[702px]:grid @min-[702px]:grid-cols-2 @min-[702px]:items-start @min-[702px]:gap-3 @min-[702px]:bg-transparent @min-[702px]:shadow-none">
        {renderCard(
          rows.slice(0, 3),
          'pt-2 [&>div:last-child]:border-b-2 @min-[702px]:[&>div:last-child]:border-b-0',
        )}
        {renderCard(rows.slice(3), 'pb-2')}
      </div>
    </section>
  );
}

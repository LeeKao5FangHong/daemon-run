import { useId } from 'react';

import { TrophyIcon } from '@/components/icons/TrophyIcon';
import { formatDistance } from '@/lib/units';
import { zhTW } from '@/locales/zh-TW';
import type { ActivityType } from '@/types/activity';
import type { PersonalRecordsResponse } from '@/types/api/trends';
import type { UnitSystem } from '@/types/enums';

const text = zhTW.trends;
const FEET_PER_METER = 3.28084;

type PersonalRecordListProps = {
  records: PersonalRecordsResponse;
  unitSystem: UnitSystem;
  // 目前選的運動類型；最快 5 公里只屬於跑步，只在「全部」或「跑步」時列出
  type?: ActivityType | 'all';
};

export function PersonalRecordList({ records, unitSystem, type = 'all' }: PersonalRecordListProps) {
  const titleId = useId();
  // 選單一運動類型時只看該類型的紀錄；後端還沒提供時各項顯示「—」，不拿全部類型的紀錄充數
  const source =
    type === 'all'
      ? records
      : (records.recordsByType?.[type] ?? {
          longestDistance: null,
          longestDuration: null,
          largestAscent: null,
          fastest5kRun: null,
        });
  const distance = formatDistance(source.longestDistance?.value, unitSystem);
  const ascent = source.largestAscent?.value;
  const fastest = source.fastest5kRun?.value;
  // 選單一類型時用該類型的最長持續週數；後端沒提供時當作沒有
  const streakWeeks =
    type === 'all' ? records.longestStreakWeeks : (records.longestStreakWeeksByType?.[type] ?? 0);
  const allRows = [
    [text.recordNames.distance, distance && `${distance.value} ${distance.unit}`],
    [
      text.recordNames.duration,
      source.longestDuration && text.duration(source.longestDuration.value),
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
    [
      text.recordNames.streak,
      // 選單一類型且還沒有該類型的持續週數（例如沒有健走紀錄）時，數據顯示「—」
      (type === 'all' || streakWeeks > 0) && text.weeks(streakWeeks),
    ],
  ] as const;
  const rows = allRows.filter(
    ([name]) => name !== text.recordNames.fastest5k || type === 'all' || type === 'run',
  );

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

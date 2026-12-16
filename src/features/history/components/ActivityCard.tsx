import { formatDate, formatDistanceKm, formatTimeRange } from '@/lib/formatActivity';
import { zhTW } from '@/locales/zh-TW';

import { formatKcalText, formatRate } from '../activityText';
import type { ActivitySummary, Selection } from '../types';
import { ActivityFrame } from './ActivityFrame';
import { MoodMark } from './MoodMark';
import { SelectMark } from './SelectMark';

type ActivityCardProps = {
  activity: ActivitySummary;
  selection?: Selection;
};

export function ActivityCard({ activity, selection }: ActivityCardProps) {
  const { type, title, startedAt, endedAt, distanceM, kcal, mood, isHidden } = activity;
  const distance = formatDistanceKm(distanceM);

  return (
    <ActivityFrame
      activity={activity}
      selection={selection}
      className="flex h-full flex-col rounded-card bg-surface px-2.5 py-2.5 text-primary shadow-card night:bg-surface-hover"
    >
      <p className="line-clamp-2 text-body font-bold break-all">{title}</p>
      {isHidden && (
        <span className="self-start rounded-full border-2 border-primary px-2 text-caption font-bold">
          {zhTW.history.hidden}
        </span>
      )}
      {/* 熱量與配速緊貼標題；窄螢幕放不下時換行 */}
      <p className="flex flex-wrap text-caption text-muted">
        <span className="whitespace-nowrap">{`${formatKcalText(kcal)}｜`}</span>
        <span className="whitespace-nowrap">{formatRate(activity)}</span>
      </p>
      <p className="-mb-3 text-caption text-muted opacity-70">{zhTW.activityType[type]}</p>
      <p data-testid="distance" className="mt-auto flex items-baseline gap-1.25 self-end pt-1">
        <span className="text-stat">{distance ?? zhTW.stat.empty}</span>
        {distance !== null && <span className="text-small">{zhTW.unit.km}</span>}
      </p>
      <div className="flex items-end justify-between gap-1">
        <p className="text-caption whitespace-nowrap text-muted opacity-70">
          <span className="block">{formatDate(startedAt)}</span>
          <span className="block">{formatTimeRange(startedAt, endedAt)}</span>
        </p>
        <div className="flex flex-col items-center">
          {mood ? (
            <MoodMark mood={mood} className="size-6" />
          ) : (
            // 沒有心情也留同樣大的位置，每張卡的公里數才會在同一個位置
            <span aria-hidden="true" data-testid="mood-slot" className="size-6" />
          )}
          {/* 「詳細」與選取圓圈放在同樣大小的位置，切換時心情圖示不會移動 */}
          <span data-testid="trailing-slot" className="flex h-9 w-11 items-start justify-center">
            {selection ? (
              <SelectMark isSelected={selection.selectedIds.has(activity.id)} />
            ) : (
              activity.remainingDays === undefined && (
                <span className="pt-2 text-caption font-bold whitespace-nowrap">
                  {zhTW.history.detail}
                </span>
              )
            )}
          </span>
        </div>
      </div>
      {activity.remainingDays !== undefined && (
        <p
          data-testid="remaining"
          className="text-caption font-bold text-[#8f1d1d] night:text-[#ffb4b4]"
        >
          {zhTW.history.remainingDays(activity.remainingDays)}
        </p>
      )}
    </ActivityFrame>
  );
}

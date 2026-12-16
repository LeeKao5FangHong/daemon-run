import { formatDateTimeRange, formatDistanceKm } from '@/lib/formatActivity';
import { zhTW } from '@/locales/zh-TW';

import { formatKcalText, formatRate } from '../activityText';
import type { ActivitySummary, Selection } from '../types';
import { ActivityFrame } from './ActivityFrame';
import { MoodMark } from './MoodMark';
import { SelectMark } from './SelectMark';

type ActivityListItemProps = {
  activity: ActivitySummary;
  selection?: Selection;
};

export function ActivityListItem({ activity, selection }: ActivityListItemProps) {
  const { type, title, startedAt, endedAt, distanceM, kcal, mood, isHidden } = activity;
  const distance = formatDistanceKm(distanceM);

  return (
    <ActivityFrame
      activity={activity}
      selection={selection}
      className={`grid h-full grid-cols-[minmax(0,1fr)_auto] gap-x-3 rounded-card bg-surface px-3.5 py-3 text-primary shadow-card night:bg-surface-hover ${isHidden && !selection ? 'opacity-50 night:opacity-70' : ''}`}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <p className="truncate text-body font-bold">{title}</p>
        </div>
        <p className="text-small text-muted">
          {`${formatKcalText(kcal)}｜${formatRate(activity)}`}
        </p>
      </div>
      <div className="flex items-start gap-2 justify-self-end">
        <span aria-hidden="true" className="mt-1.5 h-7 w-0.5 bg-primary opacity-30" />
        <p data-testid="distance" className="flex items-baseline gap-1.25 whitespace-nowrap">
          <span className="text-stat">{distance ?? zhTW.stat.empty}</span>
          {distance !== null && <span className="text-small">{zhTW.unit.km}</span>}
        </p>
      </div>
      {/* 類型緊接在熱量那行下面，日期再接在下面 */}
      <div className="self-end">
        <p className="flex items-center gap-2 text-small text-muted opacity-70">
          <span>{zhTW.activityType[type]}</span>
          {isHidden && (
            <span className="rounded-full bg-line px-2 text-caption">{zhTW.history.hidden}</span>
          )}
        </p>
        <p className="text-small text-muted opacity-70">
          {formatDateTimeRange(startedAt, endedAt)}
        </p>
        {activity.remainingDays !== undefined && (
          <p
            data-testid="remaining"
            className="text-small font-bold text-[#8f1d1d] night:text-[#ffb4b4]"
          >
            {zhTW.history.remainingDays(activity.remainingDays)}
          </p>
        )}
      </div>
      <div className="flex items-center gap-2 self-end justify-self-end">
        {mood && <MoodMark mood={mood} />}
        {/* 「詳細」與選取圓圈放在同樣大小的位置，切換時心情圖示不會移動 */}
        <span
          data-testid="trailing-slot"
          className="relative flex h-7 w-11 items-center justify-end"
        >
          {selection ? (
            <span className="absolute right-0 bottom-0 inline-flex">
              <SelectMark isSelected={selection.selectedIds.has(activity.id)} />
            </span>
          ) : (
            // 最近刪除的紀錄沒有詳情，「幾天後自動刪除」另外顯示在日期下面
            activity.remainingDays === undefined && (
              <span className="text-caption font-bold whitespace-nowrap">
                {zhTW.history.detail}
              </span>
            )
          )}
        </span>
      </div>
    </ActivityFrame>
  );
}

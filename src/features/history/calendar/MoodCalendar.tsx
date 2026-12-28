import { useState } from 'react';
import { Link } from 'react-router';

import { ErrorState } from '@/components/ErrorState';
import { IconButton } from '@/components/IconButton';
import { CheckIcon } from '@/components/icons/CheckIcon';
import { CloseIcon } from '@/components/icons/CloseIcon';
import { ChevronRightIcon } from '@/components/icons/ChevronRightIcon';
import { formatDate } from '@/lib/formatActivity';
import { fromParts, startOfDay, toParts, weekdayOf } from '@/lib/taipeiTime';
import { zhTW } from '@/locales/zh-TW';

import { dayToParam } from '../filters';
import { MoodMark } from '../components/MoodMark';
import { useMonthActivities } from './useMonthActivities';

const copy = zhTW.moodCalendar;

const NAV_CLASS =
  'focus-ring press-bounce flex size-11 cursor-pointer items-center justify-center rounded-full disabled:cursor-default disabled:opacity-30';

const dayAt = (year: number, month: number, day: number) =>
  fromParts({ year, month, day, hour: 0, minute: 0 });

type MoodCalendarProps = {
  onOpenDay?: () => void;
  onClose: () => void;
};

// 運動心情日曆（Penpot「18_Mood_Calendar」）：有運動的日子放當天心情，沒選心情的打勾，點了到紀錄查詢頁看那一天
export function MoodCalendar({ onOpenDay, onClose }: MoodCalendarProps) {
  const [today] = useState(() => startOfDay(Date.now()));
  const [month, setMonth] = useState(() => {
    const parts = toParts(today);
    return { year: parts.year, month: parts.month };
  });

  const dayCount = new Date(Date.UTC(month.year, month.month, 0)).getUTCDate();
  const days = Array.from({ length: dayCount }, (_, i) => dayAt(month.year, month.month, i + 1));
  const offset = weekdayOf(days[0]!);
  // 固定 6 列 × 7 欄 = 42 格，每個月的高度一樣，視窗頂部位置才不會跳動
  const cells = 6 * 7;
  const latest = toParts(today);
  const isLatestMonth = month.year === latest.year && month.month === latest.month;
  const { data, isError, refetch } = useMonthActivities(days[0]!, days.at(-1)!);

  function shiftMonth(step: number) {
    const date = new Date(Date.UTC(month.year, month.month - 1 + step, 1));
    setMonth({ year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 });
  }

  if (isError) return <ErrorState onRetry={() => void refetch()} />;

  return (
    <div>
      <div className="relative bg-sky px-2 pt-3">
        {/* 電腦版這一列上下共高 15 px。右上角的關閉鈕和這一列對齊；很窄的手機改靠左，才不會疊到 */}
        <div className="flex items-center justify-center gap-2 max-[359px]:justify-start max-[359px]:gap-0 lg:gap-6 lg:py-[7.5px]">
          <button
            type="button"
            aria-label={zhTW.calendar.previousMonth}
            onClick={() => shiftMonth(-1)}
            className={NAV_CLASS}
          >
            <ChevronRightIcon className="size-7 rotate-180" />
          </button>
          <p
            aria-live="polite"
            aria-label={zhTW.calendar.month(month.year, month.month)}
            className="text-[2.125rem] leading-none font-bold whitespace-nowrap"
          >
            {month.month} <span aria-hidden="true">{copy.monthNames[month.month - 1]}</span>
          </p>
          <button
            type="button"
            aria-label={zhTW.calendar.nextMonth}
            disabled={isLatestMonth}
            onClick={() => shiftMonth(1)}
            className={NAV_CLASS}
          >
            <ChevronRightIcon className="size-7" />
          </button>
        </div>
        <IconButton
          isQuiet
          aria-label={copy.close}
          onClick={onClose}
          className="absolute! top-3 right-2 night:text-white lg:top-[19.5px] lg:right-3"
        >
          <CloseIcon />
        </IconButton>
        <div aria-hidden="true" className="grid grid-cols-7 py-1.5 text-center text-small">
          {copy.weekdays.map((name, index) => (
            <span key={name} className={index === 0 || index === 6 ? 'text-rose' : ''}>
              {name}
            </span>
          ))}
        </div>
      </div>

      {/* 格線：底色透過 1px 間距露出來 */}
      <div className="m-2 grid grid-cols-7 gap-px bg-line">
        {Array.from({ length: cells }, (_, index) => {
          const day = days[index - offset];
          if (day === undefined)
            return <div key={index} className="min-h-15 bg-surface lg:min-h-20" />;
          // 列表由新到舊，同一天有多筆時取最後那一次
          const activity = data?.find((item) => startOfDay(item.startedAt) === day);
          return (
            <div
              key={index}
              className={`flex flex-col items-center bg-surface min-h-15 lg:min-h-20`}
            >
              <span className="self-start pl-1.5 text-small text-muted">{index - offset + 1}</span>
              {activity && (
                <Link
                  to={`/history?from=${dayToParam(day)}&to=${dayToParam(day)}`}
                  onClick={onOpenDay}
                  aria-label={copy.dayLabel(
                    formatDate(day),
                    activity.mood ? zhTW.history.mood[activity.mood] : zhTW.home.achieved,
                  )}
                  className="focus-ring press-bounce flex size-9 items-center justify-center rounded-full lg:size-14"
                >
                  {activity.mood ? (
                    <MoodMark mood={activity.mood} className="size-7.5 lg:size-13.5" />
                  ) : (
                    <span className="flex size-7 items-center justify-center rounded-full border-2 border-primary lg:size-12 lg:border-[3px]">
                      <CheckIcon className="size-4 lg:size-7" />
                    </span>
                  )}
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

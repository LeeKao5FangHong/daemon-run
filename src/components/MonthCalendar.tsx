import { useState } from 'react';

import { formatDate } from '@/lib/formatActivity';
import { fromParts, toParts, weekdayOf } from '@/lib/taipeiTime';
import { zhTW } from '@/locales/zh-TW';

type MonthCalendarProps = {
  // 選中的起訖日（台灣時間當天 00:00）；單選時兩者相同
  from: number;
  to: number;
  // 可選的最晚日期
  today: number;
  onPick: (day: number) => void;
};

const dayAt = (year: number, month: number, day: number) =>
  fromParts({ year, month, day, hour: 0, minute: 0 });

const NAV_CLASS =
  'focus-ring press-bounce size-10 cursor-pointer rounded-full text-title disabled:cursor-default disabled:opacity-30';

// 月曆（Penpot「55c_Date_Range_Picker」）：不能選未來
export function MonthCalendar({ from, to, today, onPick }: MonthCalendarProps) {
  const copy = zhTW.calendar;
  const [month, setMonth] = useState(() => {
    const parts = toParts(from);
    return { year: parts.year, month: parts.month };
  });

  const first = dayAt(month.year, month.month, 1);
  const dayCount = new Date(Date.UTC(month.year, month.month, 0)).getUTCDate();
  const days = Array.from({ length: dayCount }, (_, i) => dayAt(month.year, month.month, i + 1));
  const latest = toParts(today);
  const isLatestMonth = month.year === latest.year && month.month === latest.month;

  function shiftMonth(step: number) {
    const date = new Date(Date.UTC(month.year, month.month - 1 + step, 1));
    setMonth({ year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 });
  }

  return (
    <>
      <div className="mt-3 flex items-center justify-between">
        <button
          type="button"
          aria-label={copy.previousMonth}
          onClick={() => shiftMonth(-1)}
          className={NAV_CLASS}
        >
          ‹
        </button>
        <p aria-live="polite" className="font-bold">
          {copy.month(month.year, month.month)}
        </p>
        <button
          type="button"
          aria-label={copy.nextMonth}
          disabled={isLatestMonth}
          onClick={() => shiftMonth(1)}
          className={NAV_CLASS}
        >
          ›
        </button>
      </div>

      <div className="mt-1 grid grid-cols-7 gap-y-1 text-center">
        {copy.weekday.map((name) => (
          <span key={name} aria-hidden="true" className="text-caption text-muted">
            {name}
          </span>
        ))}
        {days.map((day, index) => {
          const isEnd = day === from || day === to;
          const isInRange = day >= from && day <= to;
          return (
            <div
              key={day}
              // 第一天從它的星期那一欄開始
              style={index === 0 ? { gridColumnStart: weekdayOf(first) + 1 } : undefined}
              // 起訖之間連成一條淺色帶
              className={`flex justify-center ${
                isInRange && from !== to
                  ? `bg-lime/40 ${day === from ? 'rounded-l-full' : ''} ${day === to ? 'rounded-r-full' : ''}`
                  : ''
              }`}
            >
              <button
                type="button"
                aria-label={formatDate(day)}
                aria-pressed={isEnd}
                disabled={day > today}
                onClick={() => onPick(day)}
                className={`focus-ring size-9 cursor-pointer rounded-full text-small disabled:cursor-default disabled:opacity-30 ${
                  isEnd ? 'bg-primary font-bold text-surface' : ''
                } ${day === today && !isEnd ? 'border-2 border-primary' : ''}`}
              >
                {index + 1}
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}

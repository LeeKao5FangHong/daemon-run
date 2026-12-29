import { useMemo, useState } from 'react';

import { BottomSheet } from '@/components/BottomSheet';
import { WheelColumn } from '@/components/WheelColumn';
import { zhTW } from '@/locales/zh-TW';

import { DAY_MS, fromParts, startOfDay, toParts, weekdayOf } from '@/lib/taipeiTime';
import { DatePickerSheet } from './DatePickerSheet';

// 可選的日期範圍：最新到「現在」那天，往前 180 天（目前選的日期更早時一併納入）
const DAYS_BEFORE = 180;

const HOURS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, '0'));

type DateTimeSheetProps = {
  title: string;
  value: number;
  // 可選的最晚時間（現在）；不能選未來
  max: number;
  onConfirm: (value: number) => void;
  onCancel: () => void;
};

function dayLabel(dayStart: number): string {
  const { month, day } = toParts(dayStart);
  return `${month}月${day}日 ${zhTW.record.weekday[weekdayOf(dayStart)]}`;
}

// 日期時間選擇（Penpot「47b_Time_Picker」）：從畫面下方升起，日期、時、分三列滾輪
export function DateTimeSheet({ title, value, max, onConfirm, onCancel }: DateTimeSheetProps) {
  const [isPickingDay, setIsPickingDay] = useState(false);
  // 從月曆選到比滾輪範圍更早的日期時，滾輪往前延伸到那天
  const [earliest, setEarliest] = useState(() => startOfDay(value));
  const days = useMemo(() => {
    const last = startOfDay(max);
    const first = Math.min(last - DAYS_BEFORE * DAY_MS, earliest);
    return Array.from(
      { length: Math.round((last - first) / DAY_MS) + 1 },
      (_, i) => first + i * DAY_MS,
    );
  }, [max, earliest]);
  const todayIndex = days.length - 1;

  const initial = toParts(value);
  const [dayIndex, setDayIndex] = useState(() => days.indexOf(startOfDay(value)));
  const [hour, setHour] = useState(initial.hour);
  const [minute, setMinute] = useState(initial.minute);

  // 選到最晚那天時，時與分只列到現在為止；換日或換時後超出的值自動縮回
  const latest = toParts(max);
  const isLatestDay = dayIndex === todayIndex;
  const hours = isLatestDay ? HOURS.slice(0, latest.hour + 1) : HOURS;
  const shownHour = Math.min(hour, hours.length - 1);
  const minutes =
    isLatestDay && shownHour === latest.hour ? MINUTES.slice(0, latest.minute + 1) : MINUTES;
  const shownMinute = Math.min(minute, minutes.length - 1);

  function confirm() {
    const { year, month, day } = toParts(days[dayIndex]);
    onConfirm(fromParts({ year, month, day, hour: shownHour, minute: shownMinute }));
  }

  return (
    <>
      <BottomSheet
        title={title}
        closeLabel={zhTW.record.closePicker}
        onCancel={onCancel}
        action={
          <button
            type="button"
            onClick={() => setDayIndex(todayIndex)}
            className="focus-ring press-bounce cursor-pointer rounded-full px-2 py-1 text-small font-bold text-green-deep"
          >
            {zhTW.record.today}
          </button>
        }
      >
        <div className="relative mt-3">
          {/* 選中那一列的底色，滾輪疊在上面 */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-22 h-11 rounded-input border-2 border-primary bg-lime/40"
          />
          <div className="relative grid grid-cols-[1fr_5rem_1.5rem_5rem] items-center">
            <WheelColumn
              label={zhTW.record.pickerDate}
              items={days.map(dayLabel)}
              selectedIndex={dayIndex}
              onSelect={setDayIndex}
              onPressSelected={() => setIsPickingDay(true)}
            />
            <WheelColumn
              label={zhTW.record.pickerHour}
              items={hours}
              selectedIndex={shownHour}
              onSelect={setHour}
            />
            <span aria-hidden="true" className="text-center font-bold">
              :
            </span>
            <WheelColumn
              label={zhTW.record.pickerMinute}
              items={minutes}
              selectedIndex={shownMinute}
              onSelect={setMinute}
            />
          </div>
        </div>

        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="focus-ring press-bounce h-13 flex-1 cursor-pointer rounded-full border-2 border-primary bg-surface text-button"
          >
            {zhTW.record.cancel}
          </button>
          <button
            type="button"
            onClick={confirm}
            className="focus-ring press-bounce h-13 flex-1 cursor-pointer rounded-full border-2 border-primary bg-primary text-button text-surface"
          >
            {zhTW.record.confirm}
          </button>
        </div>
      </BottomSheet>
      {/* 放在時間選單外面，收起月曆時時間選單仍在 */}
      {isPickingDay && (
        <DatePickerSheet
          value={days[dayIndex]}
          today={startOfDay(max)}
          onCancel={() => setIsPickingDay(false)}
          onConfirm={(day) => {
            const first = Math.min(startOfDay(max) - DAYS_BEFORE * DAY_MS, earliest, day);
            setEarliest(Math.min(earliest, day));
            setDayIndex(Math.round((day - first) / DAY_MS));
            setIsPickingDay(false);
          }}
        />
      )}
    </>
  );
}

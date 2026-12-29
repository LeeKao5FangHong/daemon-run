import { useState } from 'react';

import { BottomSheet } from '@/components/BottomSheet';
import { WheelColumn } from '@/components/WheelColumn';
import { zhTW } from '@/locales/zh-TW';

const text = zhTW.notify;
const pickerText = text.workoutReminder;
const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const MINUTE_STEP = 5;
const MINUTES = Array.from({ length: 60 / MINUTE_STEP }, (_, i) =>
  String(i * MINUTE_STEP).padStart(2, '0'),
);

type ReminderTimeSheetProps = {
  // HH:mm（00:00–23:59）
  value: string;
  onConfirm: (value: string) => void;
  onCancel: () => void;
};

// 運動提醒的時間選擇（Penpot「68b_Reminder_Time_Picker」）：從畫面下方升起，上午／下午、時、分三列滾輪，
// 分鐘以 5 分鐘為單位（已存的時間不是 5 的倍數時，仍會列出讓使用者看到）
export function ReminderTimeSheet({ value, onConfirm, onCancel }: ReminderTimeSheetProps) {
  const [hour24, minute] = value.split(':').map(Number) as [number, number];
  const [period, setPeriod] = useState(hour24 >= 12 ? 1 : 0);
  const [hourIndex, setHourIndex] = useState((hour24 % 12 || 12) - 1);
  const minutes = MINUTES.includes(String(minute).padStart(2, '0'))
    ? MINUTES
    : [...MINUTES, String(minute).padStart(2, '0')].toSorted();
  const [minuteIndex, setMinuteIndex] = useState(minutes.indexOf(String(minute).padStart(2, '0')));

  const confirm = () => {
    const hour = ((hourIndex + 1) % 12) + period * 12;
    onConfirm(`${String(hour).padStart(2, '0')}:${minutes[minuteIndex]}`);
  };

  return (
    <BottomSheet
      title={pickerText.sheetTitle}
      closeLabel={pickerText.closePicker}
      onCancel={onCancel}
    >
      <div className="relative mt-3">
        {/* 選中那一列的底色，滾輪疊在上面 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-22 h-11 rounded-input border-2 border-primary bg-lime/40"
        />
        <div className="relative grid grid-cols-[1fr_4rem_1.5rem_4rem] items-center">
          <WheelColumn
            label={pickerText.pickerPeriod}
            items={pickerText.periods}
            selectedIndex={period}
            onSelect={setPeriod}
          />
          <WheelColumn
            label={pickerText.pickerHour}
            items={HOURS}
            selectedIndex={hourIndex}
            onSelect={setHourIndex}
          />
          <span aria-hidden="true" className="text-center font-bold">
            :
          </span>
          <WheelColumn
            label={pickerText.pickerMinute}
            items={minutes}
            selectedIndex={minuteIndex}
            onSelect={setMinuteIndex}
          />
        </div>
      </div>
      <p className="mt-1 text-center text-small text-muted">{pickerText.minuteHint}</p>
      <div className="mt-4 flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="focus-ring press-bounce h-13 flex-1 cursor-pointer rounded-full border-2 border-primary bg-surface text-button"
        >
          {text.cancel}
        </button>
        <button
          type="button"
          onClick={confirm}
          className="focus-ring press-bounce h-13 flex-1 cursor-pointer rounded-full border-2 border-primary bg-lime text-button text-primary"
        >
          {text.confirm}
        </button>
      </div>
    </BottomSheet>
  );
}

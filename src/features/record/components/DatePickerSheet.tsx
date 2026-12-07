import { useState } from 'react';

import { BottomSheet } from '@/components/BottomSheet';
import { MonthCalendar } from '@/components/MonthCalendar';
import { zhTW } from '@/locales/zh-TW';

type DatePickerSheetProps = {
  value: number;
  today: number;
  onConfirm: (day: number) => void;
  onCancel: () => void;
};

// 單日月曆，版面依 Penpot「55c_Date_Range_Picker」
export function DatePickerSheet({ value, today, onConfirm, onCancel }: DatePickerSheetProps) {
  const [day, setDay] = useState(value);

  return (
    <BottomSheet
      title={zhTW.record.datePickerTitle}
      closeLabel={zhTW.record.closeDatePicker}
      onCancel={onCancel}
    >
      <MonthCalendar from={day} to={day} today={today} onPick={setDay} />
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
          onClick={() => onConfirm(day)}
          className="focus-ring press-bounce h-13 flex-[2] cursor-pointer rounded-full border-2 border-primary bg-lime text-button"
        >
          {zhTW.record.confirm}
        </button>
      </div>
    </BottomSheet>
  );
}

import { useState } from 'react';

import { BottomSheet } from '@/components/BottomSheet';
import { MonthCalendar } from '@/components/MonthCalendar';
import { formatDate } from '@/lib/formatActivity';
import { zhTW } from '@/locales/zh-TW';

type DateRangeSheetProps = {
  // 都是台灣時間當天 00:00
  from: number;
  to: number;
  today: number;
  onConfirm: (from: number, to: number) => void;
  onCancel: () => void;
};

// 日期範圍選擇（Penpot「55c_Date_Range_Picker」）；不能選未來
export function DateRangeSheet({ from, to, today, onConfirm, onCancel }: DateRangeSheetProps) {
  const copy = zhTW.history.datePicker;
  const [range, setRange] = useState({ from, to });
  // 下一次點日期要改哪一端
  const [editing, setEditing] = useState<'from' | 'to'>('from');
  function pick(day: number) {
    if (editing === 'from') {
      setRange({ from: day, to: Math.max(day, range.to) });
      setEditing('to');
    } else if (day < range.from) {
      // 選到比開始更早的日期，當成重新選開始
      setRange({ from: day, to: range.to });
    } else {
      setRange({ from: range.from, to: day });
      setEditing('from');
    }
  }

  return (
    <BottomSheet title={copy.title} closeLabel={copy.close} onCancel={onCancel}>
      <div className="mt-3 flex items-center gap-2">
        {(['from', 'to'] as const).map((end) => (
          <div key={end} className="contents">
            {end === 'to' && <span aria-hidden="true">～</span>}
            <button
              type="button"
              aria-pressed={editing === end}
              onClick={() => setEditing(end)}
              className={`focus-ring press-bounce flex h-12 flex-1 cursor-pointer flex-col items-center justify-center rounded-input border-2 border-primary leading-tight ${editing === end ? 'bg-lime/40' : ''}`}
            >
              <span className="text-caption text-muted">
                {end === 'from' ? copy.start : copy.end}
              </span>
              <span className="text-body font-bold">{formatDate(range[end])}</span>
            </button>
          </div>
        ))}
      </div>

      <MonthCalendar from={range.from} to={range.to} today={today} onPick={pick} />

      <div className="mt-5 flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="focus-ring press-bounce h-13 flex-1 cursor-pointer rounded-full border-2 border-primary bg-surface text-button"
        >
          {copy.cancel}
        </button>
        <button
          type="button"
          onClick={() => onConfirm(range.from, range.to)}
          className="focus-ring press-bounce h-13 flex-[2] cursor-pointer rounded-full border-2 border-primary bg-lime text-button"
        >
          {copy.confirm}
        </button>
      </div>
    </BottomSheet>
  );
}

import { useState } from 'react';

import { zhTW } from '@/locales/zh-TW';
import type { NotificationPrefs } from '@/types/api/account';

import { ReminderTimeSheet } from './ReminderTimeSheet';

const text = zhTW.notify.workoutReminder;
const DEFAULT_TIME = '19:00';
// 星期的排列順序：一到日（0 = 週日，放最後）
const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

// 提醒時間旁的星期說明
export function repeatLabel(weekdays: readonly number[]): string {
  const picked: readonly number[] = WEEKDAY_ORDER.filter((weekday) => weekdays.includes(weekday));
  const is = (expected: readonly number[]) =>
    picked.length === expected.length && expected.every((weekday) => picked.includes(weekday));
  if (picked.length === 0) return text.repeatNone;
  if (picked.length === WEEKDAY_ORDER.length) return text.repeatEveryDay;
  if (is([1, 2, 3, 4, 5])) return text.repeatWeekdays;
  if (is([6, 0])) return text.repeatWeekend;
  return text.repeatSome(picked.map((weekday) => text.weekdays[weekday]).join('、'));
}

type Reminder = NotificationPrefs['workoutReminders'][number];

type WorkoutReminderEditorProps = {
  reminders: readonly Reminder[];
  onChange: (reminders: Reminder[]) => void;
};

// 運動提醒小卡裡的時間與星期（Penpot 68_Reminder_Settings、68b）：
// 只有一個提醒時間（00:00–23:55），點「提醒時間」從下方面板選；「重複」點圓點選要提醒的星期。
// 資料仍是「星期＋時間」的清單，這裡讓每個星期都用同一個時間
export function WorkoutReminderEditor({ reminders, onChange }: WorkoutReminderEditorProps) {
  const [isPicking, setIsPicking] = useState(false);
  // 還沒選任何星期時，時間只存在畫面上；選了星期之後就以清單裡的時間為準
  const [draftTime, setDraftTime] = useState(DEFAULT_TIME);
  const time = reminders[0]?.time ?? draftTime;
  const weekdays = reminders.map((reminder) => reminder.weekday);

  const toggle = (weekday: number) => {
    const next = weekdays.includes(weekday)
      ? weekdays.filter((day) => day !== weekday)
      : [...weekdays, weekday];
    onChange(next.toSorted((a, b) => a - b).map((day) => ({ weekday: day, time })));
  };

  const pickTime = (next: string) => {
    setIsPicking(false);
    setDraftTime(next);
    if (reminders.length > 0) onChange(reminders.map(({ weekday }) => ({ weekday, time: next })));
  };

  return (
    <section
      aria-label={text.title}
      className="mt-1 flex min-w-0 flex-col gap-3 border-t border-primary/15 pt-3"
    >
      <button
        type="button"
        onClick={() => setIsPicking(true)}
        aria-haspopup="dialog"
        className="focus-ring flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-input text-left"
      >
        <span className="shrink-0 text-body font-medium whitespace-nowrap">{text.time}</span>
        <span className="text-body font-bold">{time} ›</span>
      </button>
      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="sr-only">{text.pickWeekdays}</legend>
        {/* 「重複」右邊顯示選了哪些星期 */}
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <span aria-hidden="true" className="shrink-0 text-body font-medium whitespace-nowrap">
            {text.pickWeekdays}
          </span>
          <span className="text-right text-body font-bold">{repeatLabel(weekdays)}</span>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAY_ORDER.map((weekday) => {
            const isOn = weekdays.includes(weekday);
            return (
              <button
                key={weekday}
                type="button"
                aria-pressed={isOn}
                onClick={() => toggle(weekday)}
                className={`focus-ring flex aspect-square w-full max-w-9 cursor-pointer items-center justify-center justify-self-center rounded-full border-[1.5px] border-primary text-small font-bold ${isOn ? 'bg-primary text-surface' : 'bg-surface text-primary'}`}
              >
                {text.weekdays[weekday]}
              </button>
            );
          })}
        </div>
      </fieldset>
      {isPicking && (
        <ReminderTimeSheet value={time} onConfirm={pickTime} onCancel={() => setIsPicking(false)} />
      )}
    </section>
  );
}

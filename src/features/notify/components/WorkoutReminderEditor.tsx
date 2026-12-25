import { useId, useState } from 'react';

import { Button } from '@/components/Button';
import { CloseIcon } from '@/components/icons/CloseIcon';
import { zhTW } from '@/locales/zh-TW';
import type { NotificationPrefs } from '@/types/api/account';

const text = zhTW.notify.workoutReminder;
// 最多幾個提醒（暫定，避免一天被提醒太多次）
export const MAX_WORKOUT_REMINDERS = 14;
// 星期的排列順序：一到日（0 = 週日，放最後）
const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

type Reminder = NotificationPrefs['workoutReminders'][number];

type WorkoutReminderEditorProps = {
  reminders: readonly Reminder[];
  onChange: (reminders: Reminder[]) => void;
};

const sortReminders = (list: Reminder[]) =>
  [...list].sort((a, b) => a.weekday - b.weekday || a.time.localeCompare(b.time));

// 運動提醒小卡裡的星期與時間（Penpot 68_Reminder_Settings）：
// 分隔線、「提醒時間」列、「重複」的一到日圓點；按「新增」加入，已設定的以標籤列出、可刪除
export function WorkoutReminderEditor({ reminders, onChange }: WorkoutReminderEditorProps) {
  const timeId = useId();
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [time, setTime] = useState('19:00');
  const isFull = reminders.length >= MAX_WORKOUT_REMINDERS;

  const toggle = (weekday: number) =>
    setWeekdays((current) =>
      current.includes(weekday) ? current.filter((day) => day !== weekday) : [...current, weekday],
    );

  const add = () => {
    const added = weekdays
      .filter(
        (weekday) => !reminders.some((item) => item.weekday === weekday && item.time === time),
      )
      .map((weekday) => ({ weekday, time }));
    onChange(sortReminders([...reminders, ...added]).slice(0, MAX_WORKOUT_REMINDERS));
    setWeekdays([]);
  };

  return (
    <section
      aria-label={text.title}
      className="mt-1 flex flex-col gap-3 border-t border-primary/15 pt-3"
    >
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={timeId} className="text-body font-medium">
          {text.time}
        </label>
        <input
          id={timeId}
          type="time"
          value={time}
          onChange={(event) => setTime(event.target.value)}
          className="focus-ring h-11 rounded-input border-2 border-primary bg-surface px-3 text-body font-bold text-primary"
        />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-body font-medium">{text.pickWeekdays}</legend>
        <div className="flex justify-between gap-1">
          {WEEKDAY_ORDER.map((weekday) => {
            const isOn = weekdays.includes(weekday);
            return (
              <button
                key={weekday}
                type="button"
                aria-pressed={isOn}
                onClick={() => toggle(weekday)}
                className={`focus-ring flex size-9 cursor-pointer items-center justify-center rounded-full border-[1.5px] border-primary text-small font-bold ${isOn ? 'bg-primary text-surface' : 'bg-surface text-primary'}`}
              >
                {text.weekdays[weekday]}
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className="flex justify-end">
        <Button
          variant="primary"
          size="pill"
          disabled={weekdays.length === 0 || time === '' || isFull}
          onClick={add}
        >
          {text.add}
        </Button>
      </div>
      {reminders.length === 0 ? (
        <p className="text-small text-muted">{text.empty}</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {reminders.map(({ weekday, time: at }) => (
            <li
              key={`${weekday}-${at}`}
              className="flex items-center gap-1 rounded-full border-2 border-primary bg-surface py-0.5 pr-1 pl-3 text-small font-bold"
            >
              {text.item(text.weekdays[weekday]!, at)}
              <button
                type="button"
                aria-label={text.remove(text.weekdays[weekday]!, at)}
                onClick={() =>
                  onChange(reminders.filter((r) => !(r.weekday === weekday && r.time === at)))
                }
                className="focus-ring flex size-8 cursor-pointer items-center justify-center rounded-full text-primary"
              >
                <CloseIcon className="size-5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {isFull && <p className="text-small text-muted">{text.full(MAX_WORKOUT_REMINDERS)}</p>}
    </section>
  );
}

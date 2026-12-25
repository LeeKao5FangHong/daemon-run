import { useId, useState } from 'react';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { CloseIcon } from '@/components/icons/CloseIcon';
import { zhTW } from '@/locales/zh-TW';
import type { NotificationPrefs } from '@/types/api/account';

const text = zhTW.notify.workoutReminder;
// 最多幾個提醒（暫定，避免一天被提醒太多次）
export const MAX_WORKOUT_REMINDERS = 14;

type Reminder = NotificationPrefs['workoutReminders'][number];

type WorkoutReminderEditorProps = {
  reminders: readonly Reminder[];
  onChange: (reminders: Reminder[]) => void;
};

const sortReminders = (list: Reminder[]) =>
  [...list].sort((a, b) => a.weekday - b.weekday || a.time.localeCompare(b.time));

// 運動提醒的星期與時間：點星期（可複選）、選時間，按「新增」加入清單；每個時間可以刪除
export function WorkoutReminderEditor({ reminders, onChange }: WorkoutReminderEditorProps) {
  const timeId = useId();
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [time, setTime] = useState('07:00');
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
    <Card className="max-w-none [&>div]:border-transparent">
      <section aria-label={text.title} className="flex flex-col gap-3">
        <div>
          <h3 className="text-body font-bold">{text.title}</h3>
          <p className="text-small text-muted">{text.description}</p>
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
        <fieldset className="flex flex-col gap-2">
          <legend className="text-small font-bold">{text.pickWeekdays}</legend>
          <div className="grid grid-cols-7 gap-1.5">
            {text.weekdays.map((name, weekday) => (
              <button
                key={name}
                type="button"
                aria-pressed={weekdays.includes(weekday)}
                onClick={() => toggle(weekday)}
                className={`focus-ring aspect-square w-full max-w-10 cursor-pointer justify-self-center rounded-full border-2 border-primary text-small font-bold ${weekdays.includes(weekday) ? 'bg-yellow text-ink' : 'bg-surface text-primary'}`}
              >
                {name}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor={timeId} className="text-small font-bold">
            {text.time}
          </label>
          <input
            id={timeId}
            type="time"
            value={time}
            onChange={(event) => setTime(event.target.value)}
            className="h-11 rounded-input border-2 border-primary bg-surface px-3 text-input text-input-text"
          />
          <Button
            variant="primary"
            size="pill"
            disabled={weekdays.length === 0 || time === '' || isFull}
            onClick={add}
          >
            {text.add}
          </Button>
        </div>
        {isFull && <p className="text-small text-muted">{text.full(MAX_WORKOUT_REMINDERS)}</p>}
      </section>
    </Card>
  );
}

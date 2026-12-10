import { useId } from 'react';

import { BackIcon } from '@/components/icons/BackIcon';
import { zhTW } from '@/locales/zh-TW';

import { shortDate, type Period } from './dates';

const text = zhTW.trends;
const OPTIONS = [
  { value: 'week', label: text.periods.week },
  { value: 'month', label: text.periods.month },
] as const;
const ARROW_CLASS =
  'focus-ring press-bounce flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface shadow-chip disabled:cursor-not-allowed disabled:text-disabled-text';

type PeriodSwitcherProps = {
  period: Period;
  offset: number;
  range?: { from: string; to: string };
  onChange: (period: Period, offset: number) => void;
};

// 外觀依 Penpot「15_Records_Overview」的分段膠囊
export function PeriodSwitcher({ period, offset, range, onChange }: PeriodSwitcherProps) {
  const name = useId();

  return (
    <div className="flex flex-col gap-3">
      <fieldset className="flex rounded-full bg-surface p-1 shadow-chip">
        <legend className="sr-only">{text.periodLabel}</legend>
        {OPTIONS.map((option) => (
          <label
            key={option.value}
            className={`flex h-11 flex-1 cursor-pointer items-center justify-center rounded-full text-body font-bold has-focus-visible:outline-3 has-focus-visible:outline-primary ${option.value === period ? 'bg-primary text-surface' : ''}`}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === period}
              onChange={() => onChange(option.value, 0)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </fieldset>
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label={text.previous(period)}
          onClick={() => onChange(period, offset - 1)}
          className={ARROW_CLASS}
        >
          <BackIcon />
        </button>
        <p className="flex h-11 flex-1 items-center justify-center rounded-full bg-surface text-body shadow-chip">
          {range && `${shortDate(range.from)} – ${shortDate(range.to)}`}
        </p>
        <button
          type="button"
          aria-label={text.next(period)}
          disabled={offset >= 0}
          onClick={() => onChange(period, offset + 1)}
          className={ARROW_CLASS}
        >
          <BackIcon className="size-6 rotate-180" />
        </button>
      </div>
    </div>
  );
}

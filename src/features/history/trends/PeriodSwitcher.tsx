import { BackIcon } from '@/components/icons/BackIcon';
import { zhTW } from '@/locales/zh-TW';

import { shortDate, type Period } from './dates';

const text = zhTW.trends;
const ARROW_CLASS =
  'focus-ring press-bounce flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface shadow-chip night:bg-surface-hover disabled:cursor-not-allowed disabled:text-disabled-text';

type PeriodSwitcherProps = {
  period: Period;
  offset: number;
  range?: { from: string; to: string };
  onChange: (period: Period, offset: number) => void;
  className?: string;
};

// 日期列：前後切換一週、一月或一年
export function PeriodSwitcher({
  period,
  offset,
  range,
  onChange,
  className = '',
}: PeriodSwitcherProps) {
  return (
    <div className={`flex items-center justify-between gap-2 ${className}`}>
      <button
        type="button"
        aria-label={text.previous(period)}
        onClick={() => onChange(period, offset - 1)}
        className={ARROW_CLASS}
      >
        <BackIcon />
      </button>
      <p className="flex h-11 flex-1 items-center justify-center rounded-full bg-surface text-title shadow-chip night:bg-surface-hover">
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
  );
}

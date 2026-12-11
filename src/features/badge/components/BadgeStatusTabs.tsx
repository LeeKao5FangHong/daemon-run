import { zhTW } from '@/locales/zh-TW';

export type StatusFilter = 'all' | 'earned' | 'locked';

const OPTIONS: StatusFilter[] = ['all', 'earned', 'locked'];

type BadgeStatusTabsProps = {
  value: StatusFilter;
  onChange: (value: StatusFilter) => void;
};

const copy = zhTW.badge;

// 依取得狀態切換；選中的用 aria-pressed 標示，不只靠底色
export function BadgeStatusTabs({ value, onChange }: BadgeStatusTabsProps) {
  return (
    <fieldset className="pointer-events-auto m-0 flex min-w-0 flex-wrap gap-2 border-0 p-0">
      <legend className="sr-only">{copy.statusFilter}</legend>
      {OPTIONS.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          onClick={() => onChange(option)}
          className={`focus-ring press-bounce inline-flex h-11 cursor-pointer items-center justify-center rounded-full px-3.5 text-body whitespace-nowrap shadow-chip hover:shadow-hover ${value === option ? 'bg-sky' : 'bg-surface'}`}
        >
          {option === 'all' ? copy.all : copy.status[option]}
        </button>
      ))}
    </fieldset>
  );
}

import { Button } from '@/components/Button';
import {
  DAILY_GOAL_MAX,
  DAILY_GOAL_MIN,
  DAILY_GOAL_PRESETS,
  DAILY_GOAL_STEP,
} from '@/features/user/schemas';
import { zhTW } from '@/locales/zh-TW';

const text = zhTW.user.goal;

type DailyGoalInputProps = {
  // null 表示沒有設定
  value: number | null;
  onChange: (value: number | null) => void;
  disabled?: boolean;
};

// 每日運動目標分鐘數（FR-PROF-06）：±5 分鐘、15／30／45／60 分鐘快選，可取消目標
export function DailyGoalInput({ value, onChange, disabled = false }: DailyGoalInputProps) {
  const decrease = () =>
    onChange(Math.max(DAILY_GOAL_MIN, (value ?? DAILY_GOAL_MIN) - DAILY_GOAL_STEP));
  const increase = () =>
    onChange(value === null ? DAILY_GOAL_MIN : Math.min(DAILY_GOAL_MAX, value + DAILY_GOAL_STEP));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span id="daily-goal-label" className="text-body font-bold whitespace-nowrap">
          {text.label}
        </span>
        <div className="flex items-center gap-2">
          <StepButton
            label={text.decrease}
            symbol="−"
            onClick={decrease}
            disabled={disabled || value === null || value <= DAILY_GOAL_MIN}
          />
          <output
            aria-labelledby="daily-goal-label"
            className="min-w-20 text-center text-body font-bold"
          >
            {value === null ? text.unset : `${value} ${text.unit}`}
          </output>
          <StepButton
            label={text.increase}
            symbol="＋"
            onClick={increase}
            disabled={disabled || (value !== null && value >= DAILY_GOAL_MAX)}
          />
        </div>
      </div>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">{text.presets}</legend>
        {DAILY_GOAL_PRESETS.map((minutes) => (
          <Button
            key={minutes}
            variant={value === minutes ? 'primary' : 'white'}
            size="pill"
            aria-pressed={value === minutes}
            disabled={disabled}
            onClick={() => onChange(minutes)}
            className="w-auto px-3"
          >
            {text.preset(minutes)}
          </Button>
        ))}
        <Button
          variant="white"
          size="pill"
          disabled={disabled || value === null}
          onClick={() => onChange(null)}
          className="w-auto px-3"
        >
          {text.clear}
        </Button>
      </fieldset>
      <p className="text-small text-muted">{text.hint}</p>
    </div>
  );
}

type StepButtonProps = {
  label: string;
  symbol: string;
  onClick: () => void;
  disabled: boolean;
};

function StepButton({ label, symbol, onClick, disabled }: StepButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="focus-ring press-bounce flex size-11 cursor-pointer items-center justify-center rounded-full border-2 border-primary bg-surface text-body font-bold disabled:cursor-not-allowed disabled:border-disabled-line disabled:bg-disabled disabled:text-disabled-text"
    >
      {symbol}
    </button>
  );
}

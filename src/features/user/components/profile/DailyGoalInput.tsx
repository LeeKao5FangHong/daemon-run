import {
  DAILY_GOAL_MAX,
  DAILY_GOAL_MIN,
  DAILY_GOAL_PRESETS,
  DAILY_GOAL_STEP,
} from '@/features/user/schemas';
import { zhTW } from '@/locales/zh-TW';

import { GoalIntro } from './GoalIntro';

const text = zhTW.user.goal;

// 舊資料可能超出現在的範圍，按一下就收進範圍內
const clamp = (minutes: number) => Math.min(DAILY_GOAL_MAX, Math.max(DAILY_GOAL_MIN, minutes));

type DailyGoalInputProps = {
  // null 表示沒有設定
  value: number | null;
  onChange: (value: number | null) => void;
  disabled?: boolean;
  // 還沒設定過：說明寫「立即生效」
  isFirst?: boolean;
};

// 每日運動目標分鐘數（FR-PROF-06），版面依設計稿 70_Daily_Goal：
// 大數字加左右圓鈕（±5 分鐘）、15／30／45／60 分快選，可取消目標
export function DailyGoalInput({
  value,
  onChange,
  disabled = false,
  isFirst = false,
}: DailyGoalInputProps) {
  // 減到最少再按一次就回到未設置
  const decrease = () =>
    onChange(value === null || value <= DAILY_GOAL_MIN ? null : clamp(value - DAILY_GOAL_STEP));
  const increase = () => onChange(value === null ? DAILY_GOAL_MIN : clamp(value + DAILY_GOAL_STEP));

  return (
    <div className="flex flex-col gap-5">
      <GoalIntro text={text.intro} isFirst={isFirst} />
      <div className="flex flex-col items-center gap-2">
        {/* 減少、增加鈕與目標數字在同一條水平線上 */}
        <div className="flex w-full items-center justify-between gap-2">
          <StepButton
            label={text.decrease}
            symbol="−"
            onClick={decrease}
            disabled={disabled || value === null}
          />
          <span id="daily-goal-label" className="sr-only">
            {text.label}
          </span>
          <output
            aria-labelledby="daily-goal-label"
            className={`flex h-[4.5rem] min-w-0 items-center justify-center text-center leading-none font-bold ${value === null ? 'text-[2.5rem]' : 'text-[4.5rem]'}`}
          >
            {value === null ? text.unset : value}
          </output>
          <StepButton
            label={text.increase}
            symbol="＋"
            isLime
            onClick={increase}
            disabled={disabled || (value !== null && value >= DAILY_GOAL_MAX)}
          />
        </div>
        <span className="text-body font-bold">{text.unitPerDay}</span>
        <span className="text-caption text-muted">{text.stepHint}</span>
      </div>
      <fieldset className="grid grid-cols-4 gap-2">
        <legend className="sr-only">{text.presets}</legend>
        {DAILY_GOAL_PRESETS.map((minutes) => (
          <button
            key={minutes}
            type="button"
            aria-pressed={value === minutes}
            disabled={disabled}
            onClick={() => onChange(minutes)}
            className={`focus-ring press-bounce h-10 cursor-pointer rounded-full border-2 border-primary text-small font-bold disabled:cursor-not-allowed disabled:border-disabled-line disabled:bg-disabled disabled:text-disabled-text ${
              value === minutes ? 'bg-primary text-surface' : 'bg-surface text-primary'
            }`}
          >
            {text.preset(minutes)}
          </button>
        ))}
      </fieldset>
      <button
        type="button"
        disabled={disabled || value === null}
        onClick={() => onChange(null)}
        className="focus-ring cursor-pointer self-center rounded-full px-3 py-1 text-small font-bold underline underline-offset-4 disabled:cursor-not-allowed disabled:text-disabled-text disabled:no-underline"
      >
        {text.clear}
      </button>
    </div>
  );
}

type StepButtonProps = {
  label: string;
  symbol: string;
  isLime?: boolean;
  onClick: () => void;
  disabled: boolean;
};

export function StepButton({ label, symbol, isLime = false, onClick, disabled }: StepButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={`focus-ring press-bounce flex size-14 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-primary text-title font-bold disabled:cursor-not-allowed disabled:border-disabled-line disabled:bg-disabled disabled:text-disabled-text min-[360px]:size-16 ${
        isLime ? 'bg-lime text-primary' : 'bg-surface text-primary'
      }`}
    >
      {symbol}
    </button>
  );
}

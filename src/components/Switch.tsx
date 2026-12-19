import { useId, type ReactNode } from 'react';

import { FieldError } from './FieldError';

type SwitchProps = {
  label: string;
  isChecked: boolean;
  onChange: (isChecked: boolean) => void;
  disabled?: boolean;
  error?: string;
  // 文字緊貼開關、整組靠右；預設是文字靠左、開關靠右
  isCompact?: boolean;
  // 接在文字後面的控制項
  before?: ReactNode;
};

export function Switch({
  label,
  isChecked,
  onChange,
  disabled = false,
  error,
  isCompact,
  before,
}: SwitchProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const errorId = `${id}-error`;

  return (
    <div>
      <div
        className={`flex items-center ${isCompact ? 'justify-end gap-2' : 'justify-between gap-3'}`}
      >
        {/* before 靠左緊接在文字後面，放不下時換到文字下方 */}
        <div
          className={`flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 ${before ? 'mr-auto' : ''}`}
        >
          <label id={labelId} htmlFor={id} className="text-body">
            {label}
          </label>
          {before}
        </div>
        <button
          id={id}
          type="button"
          role="switch"
          aria-checked={isChecked}
          aria-labelledby={labelId}
          aria-describedby={error ? errorId : undefined}
          disabled={disabled}
          onClick={() => onChange(!isChecked)}
          className={`focus-ring relative h-7.5 w-13 shrink-0 cursor-pointer rounded-full border-thin transition-colors duration-300 motion-reduce:transition-none disabled:cursor-not-allowed disabled:border-disabled-line disabled:bg-disabled ${error ? 'border-error' : 'border-primary'} ${isChecked ? 'bg-green enabled:hover:bg-green-hover' : 'bg-line'}`}
        >
          <span
            aria-hidden="true"
            // 圓鈕左右滑動，帶一點回彈
            className={`absolute top-1/2 left-0.5 size-6 -translate-y-1/2 rounded-full border-thin bg-surface transition-[translate] duration-300 ease-bounce motion-reduce:transition-none ${disabled ? 'border-disabled-line' : 'border-primary'} ${isChecked ? 'translate-x-5.5' : ''}`}
          />
        </button>
      </div>
      {error && <FieldError id={errorId} message={error} />}
    </div>
  );
}

import { useId, type ReactNode } from 'react';

import { FieldError } from './FieldError';
import { CheckIcon } from './icons/CheckIcon';

type RadioOption<T extends string> = {
  value: T;
  label: string;
  icon?: ReactNode;
};

type RadioGroupProps<T extends string> = {
  label: string;
  options: readonly RadioOption<T>[];
  // undefined 代表還沒選（例如註冊時的性別）
  value: T | undefined;
  onChange: (value: T) => void;
  disabled?: boolean;
  error?: string;
};

// 單選的選項按鈕群組，UnitSystemPicker、ActivityTypePicker 共用。
// 用原生 radio：方向鍵切換、Tab 進出群組都由瀏覽器處理（NFR-COM-06）。
// 選取中的選項除了底色還加勾號，狀態不只靠顏色。
export function RadioGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
  error,
}: RadioGroupProps<T>) {
  const name = useId();
  const errorId = `${name}-error`;

  return (
    <fieldset
      aria-describedby={error ? errorId : undefined}
      aria-invalid={error ? true : undefined}
      disabled={disabled}
    >
      <legend className="mb-1 text-body">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const isSelected = option.value === value;
          return (
            <label
              key={option.value}
              className={`inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full border-2 px-4 text-body has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary has-disabled:cursor-not-allowed has-disabled:border-disabled-line has-disabled:text-disabled-text ${error ? 'border-error' : 'border-primary'} ${isSelected ? 'bg-sky' : 'bg-surface hover:bg-surface-hover'}`}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={isSelected}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              {isSelected && <CheckIcon className="size-4" />}
              {option.icon}
              {option.label}
            </label>
          );
        })}
      </div>
      {error && <FieldError id={errorId} message={error} />}
    </fieldset>
  );
}

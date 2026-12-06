import { useId, type ComponentProps } from 'react';

import { FieldError } from './FieldError';
import { CheckIcon } from './icons/CheckIcon';

type CheckboxProps = Omit<ComponentProps<'input'>, 'type'> & {
  label: string;
  error?: string;
};

export function Checkbox({ label, error, id, className = '', ...props }: CheckboxProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;

  return (
    <div className={className}>
      <div className="flex items-center gap-2">
        <span className="relative inline-flex size-5.5 shrink-0">
          <input
            id={inputId}
            type="checkbox"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className={`peer focus-ring size-5.5 cursor-pointer appearance-none rounded-check border-2 checked:border-primary checked:bg-primary enabled:checked:hover:bg-primary-hover disabled:cursor-not-allowed disabled:border-disabled-line disabled:bg-disabled disabled:checked:bg-disabled-line ${error ? 'border-error bg-error-soft' : 'border-primary bg-surface enabled:hover:bg-surface-hover'}`}
            {...props}
          />
          <CheckIcon className="pointer-events-none absolute inset-0.75 hidden size-4 text-surface peer-checked:block" />
        </span>
        <label htmlFor={inputId} className="text-body">
          {label}
        </label>
      </div>
      {error && <FieldError id={errorId} message={error} />}
    </div>
  );
}

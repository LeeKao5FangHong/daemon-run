import { useId, type ComponentProps } from 'react';

import { FieldError } from './FieldError';
import { ChevronDownIcon } from './icons/ChevronDownIcon';

type SelectFieldProps = ComponentProps<'select'> & {
  label: string;
  hideLabel?: boolean;
  options: readonly { value: string; label: string }[];
  placeholder?: string;
  error?: string;
};

export function SelectField({
  label,
  hideLabel = false,
  options,
  placeholder,
  error,
  id,
  className = '',
  'aria-describedby': describedBy,
  ...props
}: SelectFieldProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const errorId = `${selectId}-error`;

  return (
    <div className={`w-full max-w-80 ${className}`}>
      <label htmlFor={selectId} className={hideLabel ? 'sr-only' : 'mb-1 block text-body'}>
        {label}
      </label>
      <div className="relative">
        <select
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={[describedBy, error && errorId].filter(Boolean).join(' ') || undefined}
          className={`peer h-13 w-full cursor-pointer appearance-none rounded-input border-2 focus:outline-hidden enabled:focus:border-green pr-12 pl-4 text-input text-input-text disabled:cursor-not-allowed disabled:border-disabled-line disabled:bg-disabled-soft disabled:text-disabled-text ${error ? 'border-error bg-error-soft' : 'border-primary bg-surface enabled:hover:bg-surface-hover enabled:focus:bg-surface-hover'}`}
          {...props}
        >
          {placeholder !== undefined && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-primary peer-disabled:text-disabled-text" />
      </div>
      {error && <FieldError id={errorId} message={error} />}
    </div>
  );
}

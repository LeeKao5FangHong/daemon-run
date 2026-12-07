import { useId, type ComponentProps } from 'react';

import { FieldError } from './FieldError';
import { CheckIcon } from './icons/CheckIcon';

type TextFieldProps = ComponentProps<'input'> & {
  label: string;
  hideLabel?: boolean;
  error?: string;
  // 通過驗證時在欄位後方顯示勾號，內容是勾號的說明文字
  validLabel?: string;
};

export function TextField({
  label,
  hideLabel = false,
  error,
  validLabel,
  id,
  className = '',
  'aria-describedby': describedBy,
  ...props
}: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const isValid = !error && validLabel !== undefined;

  return (
    <div className={`w-full max-w-80 ${className}`}>
      <label htmlFor={inputId} className={hideLabel ? 'sr-only' : 'mb-1 block text-body'}>
        {label}
      </label>
      <div className="relative">
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={[describedBy, error && errorId].filter(Boolean).join(' ') || undefined}
          className={`h-13 w-full rounded-input border-2 focus:outline-hidden enabled:focus:border-green-deep px-4 text-input text-input-text placeholder:text-placeholder disabled:cursor-not-allowed disabled:border-disabled-line disabled:bg-disabled-soft disabled:text-disabled-text ${error ? 'border-error bg-error-soft' : 'border-primary bg-surface enabled:hover:bg-surface-hover enabled:focus:bg-surface-hover'} ${isValid ? 'pr-12' : ''}`}
          {...props}
        />
        {isValid && (
          <span className="absolute top-1/2 right-4 -translate-y-1/2 text-primary">
            <CheckIcon className="size-5" />
            <span className="sr-only">{validLabel}</span>
          </span>
        )}
      </div>
      {error && <FieldError id={errorId} message={error} />}
    </div>
  );
}

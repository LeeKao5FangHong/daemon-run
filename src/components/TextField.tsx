import { useId, type ComponentProps, type ReactNode } from 'react';

import { FieldError } from './FieldError';
import { CheckIcon } from './icons/CheckIcon';

type TextFieldProps = ComponentProps<'input'> & {
  label: string;
  hideLabel?: boolean;
  error?: string;
  // 只標示欄位有誤、不顯示訊息，例如登入失敗時的信箱欄（訊息在密碼欄下方）
  invalid?: boolean;
  // 通過驗證時在欄位後方顯示勾號，內容是勾號的說明文字
  validLabel?: string;
  // 放在輸入框右側的按鈕或圖示，例如顯示密碼；有值時取代勾號的位置
  endAdornment?: ReactNode;
};

export function TextField({
  label,
  hideLabel = false,
  error,
  invalid = false,
  validLabel,
  endAdornment,
  id,
  className = '',
  'aria-describedby': describedBy,
  ...props
}: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const hasError = Boolean(error) || invalid;
  const isValid = !hasError && validLabel !== undefined && endAdornment === undefined;
  const hasEnd = isValid || endAdornment !== undefined;

  return (
    <div className={`w-full max-w-80 ${className}`}>
      <label htmlFor={inputId} className={hideLabel ? 'sr-only' : 'mb-1 block text-body'}>
        {label}
      </label>
      <div className="relative">
        <input
          id={inputId}
          aria-invalid={hasError ? true : undefined}
          aria-describedby={[describedBy, error && errorId].filter(Boolean).join(' ') || undefined}
          className={`h-13 w-full rounded-input border-2 focus:outline-hidden enabled:focus:border-green-deep px-4 text-input text-input-text placeholder:text-placeholder disabled:cursor-not-allowed disabled:border-disabled-line disabled:bg-disabled-soft disabled:text-disabled-text ${hasError ? 'border-error bg-error-soft' : 'border-primary bg-surface enabled:hover:bg-surface-hover enabled:focus:bg-surface-hover'} ${hasEnd ? 'pr-12' : ''}`}
          {...props}
        />
        {isValid && (
          <span className="absolute top-1/2 right-4 -translate-y-1/2 text-primary">
            <CheckIcon className="size-5" />
            <span className="sr-only">{validLabel}</span>
          </span>
        )}
        {endAdornment !== undefined && (
          <span className="absolute top-1/2 right-2 flex -translate-y-1/2">{endAdornment}</span>
        )}
      </div>
      {error && <FieldError id={errorId} message={error} />}
    </div>
  );
}

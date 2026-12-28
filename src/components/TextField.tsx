import { useId, type ComponentProps, type ReactNode } from 'react';

import { FieldError } from './FieldError';
import { CheckIcon } from './icons/CheckIcon';

type TextFieldProps = ComponentProps<'input'> & {
  label: string;
  hideLabel?: boolean;
  // 浮動標籤：沒有輸入時標籤顯示在框內，聚焦或有值時移到框的上緣（登入、註冊頁，設計稿 03、04）
  floatingLabel?: boolean;
  // 沒有左側圖示的浮動標籤欄位，和有圖示的欄位排在一起時使用：標籤移到上緣後左緣對齊
  alignFloatedLabel?: boolean;
  error?: string;
  // 只標示欄位有誤、不顯示訊息，例如登入失敗時的信箱欄（訊息在密碼欄下方）
  invalid?: boolean;
  // 這一欄的錯誤不跳小提示（畫面已有另一則提示）
  isErrorToastOff?: boolean;
  // 通過驗證時在欄位後方顯示勾號，內容是勾號的說明文字
  validLabel?: string;
  // 放在輸入框左側的裝飾圖示，例如信箱的信封（設計稿 24_Forgot_Password）
  startIcon?: ReactNode;
  // 放在輸入框右側的按鈕或圖示，例如顯示密碼；有值時取代勾號的位置
  endAdornment?: ReactNode;
};

export function TextField({
  label,
  hideLabel = false,
  floatingLabel = false,
  alignFloatedLabel = false,
  error,
  invalid = false,
  isErrorToastOff = false,
  validLabel,
  startIcon,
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
      {!floatingLabel && (
        <label htmlFor={inputId} className={hideLabel ? 'sr-only' : 'mb-1 block text-body'}>
          {label}
        </label>
      )}
      <div className="relative">
        <input
          id={inputId}
          aria-invalid={hasError ? true : undefined}
          aria-describedby={[describedBy, error && errorId].filter(Boolean).join(' ') || undefined}
          className={`peer h-13 w-full rounded-input border-2 focus:outline-hidden enabled:focus:border-green-deep night:enabled:focus:border-sky px-4 text-input text-input-text autofill:text-ink ${startIcon ? 'pl-11' : ''} placeholder:text-placeholder disabled:cursor-not-allowed disabled:border-disabled-line disabled:bg-disabled-soft disabled:text-disabled-text ${hasError ? 'border-error bg-error-soft' : 'border-primary bg-surface enabled:hover:bg-surface-hover enabled:focus:bg-surface-hover'} ${hasEnd ? 'pr-12' : ''}`}
          {...props}
          // 浮動標籤靠 :placeholder-shown 判斷有沒有值，所以要有一個空白的 placeholder
          placeholder={floatingLabel ? ' ' : props.placeholder}
        />
        {floatingLabel && (
          <label
            htmlFor={inputId}
            className={`pointer-events-none absolute top-1/2 ${startIcon ? 'left-10' : 'left-3.5'} ${alignFloatedLabel ? 'peer-focus:left-10 peer-[:not(:placeholder-shown)]:left-10' : ''} -translate-y-1/2 rounded-full px-1 text-input text-primary transition-all motion-reduce:transition-none peer-focus:top-0 peer-focus:text-small peer-focus:font-bold peer-[:not(:placeholder-shown)]:top-0 peer-[:not(:placeholder-shown)]:text-small peer-[:not(:placeholder-shown)]:font-bold ${hasError ? 'peer-focus:bg-error-soft peer-[:not(:placeholder-shown)]:bg-error-soft' : 'peer-focus:bg-surface peer-[:not(:placeholder-shown)]:bg-surface'} peer-disabled:text-disabled-text`}
          >
            {label}
          </label>
        )}
        {startIcon !== undefined && (
          <span className="pointer-events-none absolute top-1/2 left-4 flex -translate-y-1/2 text-primary peer-autofill:text-ink">
            {startIcon}
          </span>
        )}
        {isValid && (
          <span className="absolute top-1/2 right-4 -translate-y-1/2 text-primary peer-autofill:text-ink">
            <CheckIcon className="size-5" />
            <span className="sr-only">{validLabel}</span>
          </span>
        )}
        {endAdornment !== undefined && (
          // 瀏覽器自動填入時輸入框底色是淺的，右側的按鈕（顯示密碼的眼睛等）改成深藍字才看得見
          <span className="absolute top-1/2 right-2 flex -translate-y-1/2 peer-autofill:**:text-ink">
            {endAdornment}
          </span>
        )}
      </div>
      {error && <FieldError id={errorId} message={error} isToastOff={isErrorToastOff} />}
    </div>
  );
}

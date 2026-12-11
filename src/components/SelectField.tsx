import { useEffect, useId, useRef, useState } from 'react';

import { FieldError } from './FieldError';
import { ChevronDownIcon } from './icons/ChevronDownIcon';

type SelectFieldProps = {
  label: string;
  hideLabel?: boolean;
  // 浮動標籤：沒選時標籤顯示在框內、靠左，選了以後移到框的上緣；外框和 TextField 一樣（建立角色頁，設計稿 05）
  floatingLabel?: boolean;
  options: readonly { value: string; label: string }[];
  placeholder?: string;
  error?: string;
  id?: string;
  name?: string;
  className?: string;
  disabled?: boolean;
  // 與膠囊輸入欄同高同字級（高 44、內文字級、文字靠左），建立紀錄表單用
  compact?: boolean;
  // 受控時給 value；不給則以 defaultValue 為起始值，由元件自己記住
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  'aria-describedby'?: string;
};

// 與排序選單相同的樣式：點開後同一張白色圓角卡向下展開其餘選項
export function SelectField({
  label,
  hideLabel = false,
  floatingLabel = false,
  options,
  placeholder,
  error,
  id,
  name,
  className = '',
  disabled = false,
  compact = false,
  value,
  defaultValue = '',
  onChange,
  'aria-describedby': describedBy,
}: SelectFieldProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const labelId = `${selectId}-label`;
  const errorId = `${selectId}-error`;
  const [innerValue, setInnerValue] = useState(defaultValue);
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const current = value ?? innerValue;
  const selected = options.find((option) => option.value === current);

  useEffect(() => {
    if (!isOpen) return;
    const pointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const keyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setIsOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', pointerDown);
    document.addEventListener('keydown', keyDown);
    return () => {
      document.removeEventListener('pointerdown', pointerDown);
      document.removeEventListener('keydown', keyDown);
    };
  }, [isOpen]);

  function choose(next: string) {
    setInnerValue(next);
    setIsOpen(false);
    buttonRef.current?.focus();
    onChange?.(next);
  }

  const frameClass = error
    ? 'border-2 border-error bg-error-soft'
    : disabled
      ? 'bg-disabled-soft'
      : 'bg-surface';
  // 浮動標籤版的外框和 TextField 相同；外框佔 2 px，按鈕少 4 px，總高才會和輸入框一樣
  const floatingFrameClass = floatingLabel && !error ? 'border-2 border-primary' : '';
  const isFloated = Boolean(selected) || isOpen;

  return (
    <div className={`w-full max-w-80 ${className}`}>
      <span
        id={labelId}
        className={
          hideLabel || floatingLabel
            ? 'sr-only'
            : compact
              ? 'mb-2 block pl-5 text-small font-bold'
              : 'mb-1 block text-body'
        }
      >
        {label}
      </span>
      {name && <input type="hidden" name={name} value={current} />}
      {/* 外層固定佔一個欄位的高度，展開時蓋在下方內容上、不推動版面 */}
      <div ref={ref} className={`relative ${compact ? 'h-11' : 'h-13'}`}>
        {floatingLabel && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute left-3.5 z-30 rounded-full px-1 text-primary transition-all motion-reduce:transition-none ${isFloated ? `top-0 -translate-y-1/2 text-small font-bold ${error ? 'bg-error-soft' : 'bg-surface'}` : 'top-1/2 -translate-y-1/2 text-input'}`}
          >
            {label}
          </span>
        )}
        <div
          className={`absolute inset-x-0 top-0 ${isOpen ? 'z-20' : 'z-10'} overflow-hidden ${compact ? 'rounded-[22px]' : 'rounded-[26px]'} ${frameClass} ${floatingFrameClass} ${isOpen ? 'shadow-dialog' : disabled || compact || floatingLabel ? '' : 'shadow-chip'}`}
        >
          <button
            ref={buttonRef}
            id={selectId}
            type="button"
            aria-expanded={isOpen}
            aria-labelledby={`${labelId} ${selectId}`}
            aria-describedby={
              [describedBy, error && errorId].filter(Boolean).join(' ') || undefined
            }
            disabled={disabled}
            onClick={() => setIsOpen((open) => !open)}
            className={`focus-ring press-bounce relative flex w-full items-center rounded-full enabled:cursor-pointer disabled:cursor-not-allowed disabled:text-disabled-text ${compact ? 'h-11 justify-start px-5 text-body' : floatingLabel ? 'h-12 justify-start px-4 text-input' : 'h-13 justify-center px-10 text-input'} ${selected ? 'text-input-text' : 'text-placeholder'}`}
          >
            {selected?.label ?? (floatingLabel ? '' : (placeholder ?? ''))}
            <ChevronDownIcon
              aria-hidden="true"
              className={`absolute top-1/2 right-4 size-5 -translate-y-1/2 text-primary ${isOpen ? 'rotate-180' : ''} ${disabled ? 'text-disabled-text' : ''}`}
            />
          </button>
          {isOpen && (
            <ul aria-labelledby={labelId} className="flex flex-col pb-2">
              {options
                .filter((option) => option.value !== current)
                .map((option) => (
                  <li key={option.value}>
                    <button
                      type="button"
                      onClick={() => choose(option.value)}
                      className={`focus-ring flex h-11 w-full cursor-pointer items-center rounded-full text-input-text hover:bg-surface-hover ${compact ? 'justify-start px-5 text-body' : floatingLabel ? 'justify-start px-4 text-input' : 'justify-center text-input'}`}
                    >
                      {option.label}
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </div>
      </div>
      {error && <FieldError id={errorId} message={error} />}
    </div>
  );
}

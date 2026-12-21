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

// 距可視範圍邊緣至少留的距離
const EDGE_PX = 16;

// 欄位所在的捲動區（例如設定視窗的內容區）
function findScroller(element: HTMLElement) {
  let scroller = element.parentElement;
  while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) {
    scroller = scroller.parentElement;
  }
  return scroller;
}

// 一個選項的高度，加上清單下方留白和外框
const OPTION_PX = 44;
const LIST_EXTRA_PX = 12;

type Drop = {
  isUpward: boolean;
  // 往下開時是上緣位置，往上開時是距畫面底部的距離
  offset: number;
  left: number;
  width: number;
  height: number;
};

// 展開的範圍：所在視窗（沒有就是整個畫面）內縮 16 px。往上能顯示更多就往上開
function placeDrop(field: HTMLElement, optionCount: number): Drop {
  const rect = field.getBoundingClientRect();
  const dialog = field.closest('dialog')?.getBoundingClientRect();
  const top = Math.max(dialog?.height ? dialog.top : 0, 0) + EDGE_PX;
  const bottom =
    Math.min(dialog?.height ? dialog.bottom : window.innerHeight, window.innerHeight) - EDGE_PX;
  const natural = rect.height + optionCount * OPTION_PX + LIST_EXTRA_PX;
  const below = bottom - rect.top;
  const above = rect.bottom - top;
  const isUpward = natural > below && above > below;
  return {
    isUpward,
    offset: isUpward ? window.innerHeight - rect.bottom : rect.top,
    left: rect.left,
    width: rect.width,
    height: Math.min(natural, isUpward ? above : below),
  };
}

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
  // 展開時的位置與高度（固定定位，才不會被捲動區裁掉），選項超過就在清單裡捲動
  const [drop, setDrop] = useState<Drop>();
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const current = value ?? innerValue;
  const selected = options.find((option) => option.value === current);
  const listCount = options.filter((option) => option.value !== current).length;

  // 清單開著時，後面的畫面不能捲動
  useEffect(() => {
    if (!isOpen || !ref.current) return;
    const scroller = findScroller(ref.current);
    if (!scroller) return;
    const { overflowY } = scroller.style;
    scroller.style.overflowY = 'hidden';
    return () => {
      scroller.style.overflowY = overflowY;
    };
  }, [isOpen]);

  // 手機鍵盤收起或畫面大小改變後欄位會移動，固定定位的清單要跟著重算
  useEffect(() => {
    if (!isOpen) return;
    const reposition = () => {
      if (ref.current) setDrop(placeDrop(ref.current, listCount));
    };
    const targets = [window, window.visualViewport];
    targets.forEach((target) => target?.addEventListener('resize', reposition));
    window.visualViewport?.addEventListener('scroll', reposition);
    return () => {
      targets.forEach((target) => target?.removeEventListener('resize', reposition));
      window.visualViewport?.removeEventListener('scroll', reposition);
    };
  }, [isOpen, listCount]);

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

  function toggle() {
    if (!isOpen && ref.current) {
      setDrop(placeDrop(ref.current, listCount));
    }
    setIsOpen((open) => !open);
  }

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
  const isFloated = Boolean(selected);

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
            className={`pointer-events-none absolute left-3.5 z-30 ${isOpen && drop?.isUpward ? 'invisible' : ''} rounded-full px-1 text-primary transition-all motion-reduce:transition-none ${isFloated ? `top-0 -translate-y-1/2 text-small font-bold ${error ? 'bg-error-soft' : 'bg-surface'}` : 'top-1/2 -translate-y-1/2 text-input'}`}
          >
            {label}
          </span>
        )}
        <div
          style={
            isOpen && drop
              ? {
                  [drop.isUpward ? 'bottom' : 'top']: drop.offset,
                  left: drop.left,
                  width: drop.width,
                  maxHeight: drop.height,
                }
              : undefined
          }
          className={`flex ${isOpen && drop?.isUpward ? 'flex-col-reverse' : 'flex-col'} ${isOpen ? 'fixed' : 'absolute inset-x-0 top-0'} ${isOpen ? 'z-20' : 'z-10'} overflow-hidden ${compact ? 'rounded-[22px]' : 'rounded-[26px]'} ${frameClass} ${floatingFrameClass} ${isOpen ? 'shadow-dialog' : disabled || compact || floatingLabel ? '' : 'shadow-chip'}`}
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
            onClick={toggle}
            className={`focus-ring press-bounce relative flex w-full shrink-0 items-center rounded-full enabled:cursor-pointer disabled:cursor-not-allowed disabled:text-disabled-text ${compact ? 'h-11 justify-start px-5 text-body' : floatingLabel ? 'h-12 justify-center px-10 text-input' : 'h-13 justify-center px-10 text-input'} ${selected ? 'text-input-text' : 'text-placeholder'}`}
          >
            {selected?.label ?? (floatingLabel ? '' : (placeholder ?? ''))}
            <ChevronDownIcon
              aria-hidden="true"
              className={`absolute top-1/2 right-4 size-5 -translate-y-1/2 text-primary ${isOpen ? 'rotate-180' : ''} ${disabled ? 'text-disabled-text' : ''}`}
            />
          </button>
          {isOpen && (
            <ul
              aria-labelledby={labelId}
              className={`flex min-h-0 flex-col overflow-y-auto overscroll-contain ${drop?.isUpward ? 'pt-2' : 'pb-2'}`}
            >
              {options
                .filter((option) => option.value !== current)
                .map((option) => (
                  <li key={option.value} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => choose(option.value)}
                      className={`focus-ring flex h-11 w-full cursor-pointer items-center rounded-full text-input-text hover:bg-surface-hover ${compact ? 'justify-start px-5 text-body' : 'justify-center text-input'}`}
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

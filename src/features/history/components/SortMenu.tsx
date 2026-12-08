import { useEffect, useRef, useState } from 'react';

import { SortIcon } from '@/components/icons/SortIcon';
import { zhTW } from '@/locales/zh-TW';

import { SORT_KEYS } from '../sort';
import type { SortKey } from '../types';

type SortMenuProps = {
  value: SortKey;
  onChange: (value: SortKey) => void;
};

// 排序按鈕與選單：點下去同一張白色圓角卡向下展開其餘選項
export function SortMenu({ value, onChange }: SortMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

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

  return (
    // 外層固定佔一顆按鈕的大小，展開時蓋在紀錄上、不推動版面
    <div ref={ref} className="pointer-events-auto relative ml-auto h-11 w-25 shrink-0">
      <div
        className={`absolute inset-x-0 top-0 overflow-hidden rounded-[22px] bg-surface ${isOpen ? 'shadow-dialog' : 'shadow-chip'}`}
      >
        <button
          ref={buttonRef}
          type="button"
          aria-label={`${zhTW.history.sortBy}：${zhTW.history.sort[value]}`}
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
          className="focus-ring press-bounce flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full text-body"
        >
          {zhTW.history.sort[value]}
          <SortIcon />
        </button>
        {isOpen && (
          <ul aria-label={zhTW.history.sortMenu} className="flex flex-col pb-2">
            {SORT_KEYS.filter((key) => key !== value).map((key) => (
              <li key={key}>
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    buttonRef.current?.focus();
                    onChange(key);
                  }}
                  className="focus-ring flex h-11 w-full cursor-pointer items-center justify-center rounded-full text-body hover:bg-surface-hover"
                >
                  {zhTW.history.sort[key]}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

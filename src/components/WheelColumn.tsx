import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from 'react';

// 一列滾輪：每列 44 px，可見 5 列，中間那列是選中的
export const ROW_HEIGHT = 44;
const SETTLE_MS = 120;

type WheelColumnProps = {
  label: string;
  items: readonly string[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  className?: string;
  // 點已經選中的那一列
  onPressSelected?: () => void;
};

export function WheelColumn({
  label,
  items,
  selectedIndex,
  onSelect,
  className = '',
  onPressSelected,
}: WheelColumnProps) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // 選到的項目捲到正中間
  // 沒有依賴項的 effect 在每次渲染後檢查；第一次要等對話框打開（有版面）後才捲得動，所以用一般 effect
  useEffect(() => {
    const element = ref.current;
    if (element && Math.abs(element.scrollTop - selectedIndex * ROW_HEIGHT) > 1) {
      element.scrollTop = selectedIndex * ROW_HEIGHT;
    }
  });

  useLayoutEffect(() => () => clearTimeout(timer.current), []);

  // 手指停止滑動後，以最靠近中間的那一列為準
  function handleScroll() {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const element = ref.current;
      if (!element) return;
      const index = Math.min(
        items.length - 1,
        Math.max(0, Math.round(element.scrollTop / ROW_HEIGHT)),
      );
      if (index !== selectedIndex) onSelect(index);
    }, SETTLE_MS);
  }

  function handleKeyDown(event: KeyboardEvent) {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = Math.min(items.length - 1, Math.max(0, selectedIndex + step));
    if (next === selectedIndex) return;
    onSelect(next);
    // 焦點跟著移到新選中的那一列
    requestAnimationFrame(() => ref.current?.querySelectorAll('button')[next]?.focus());
  }

  return (
    <fieldset className={`m-0 min-w-0 border-0 p-0 ${className}`}>
      <legend className="sr-only">{label}</legend>
      <div
        ref={ref}
        onScroll={handleScroll}
        className="h-55 snap-y snap-mandatory overflow-y-auto overscroll-contain py-22 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item, index) => {
          const distance = Math.abs(index - selectedIndex);
          return (
            <button
              key={`${item}-${index}`}
              type="button"
              // 只有選中的那一列能用 Tab 進入，上下鍵換列
              tabIndex={index === selectedIndex ? 0 : -1}
              aria-pressed={index === selectedIndex}
              onClick={() => (distance === 0 ? onPressSelected?.() : onSelect(index))}
              aria-haspopup={distance === 0 && onPressSelected ? 'dialog' : undefined}
              onKeyDown={handleKeyDown}
              className={`focus-ring flex h-11 w-full cursor-pointer snap-center items-center justify-center text-body whitespace-nowrap ${
                distance === 0
                  ? 'font-bold text-primary'
                  : distance === 1
                    ? 'text-primary/70'
                    : 'text-primary/35'
              }`}
            >
              {item}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

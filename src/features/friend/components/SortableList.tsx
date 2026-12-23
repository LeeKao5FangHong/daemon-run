import { useRef, useState, type ReactNode } from 'react';

import { prefersStillness } from '@/lib/motion';

import { clampDelta, dragTargetIndex, shiftOf } from '../sortable';

type HandleRenderProps = { handle: ReactNode; isDragging: boolean };

type SortableListProps<T> = {
  label: string;
  items: readonly T[];
  getKey: (item: T) => string;
  handleLabel: (item: T) => string;
  onMove: (from: number, to: number) => void;
  renderItem: (item: T, index: number, props: HandleRenderProps) => ReactNode;
};

type Drag = {
  from: number;
  startY: number;
  delta: number;
  target: number;
  // 相鄰兩列的間距（列高加間隙），按下去時量好，拖曳中不再讀版面
  step: number;
  // 放開後正在滑進定位
  isSettling: boolean;
};

// 放開後滑進定位與其他列讓位的動畫長度
const SETTLE_MS = 160;
const SHIFT_MS = 200;

// 可以拖曳排序的清單：按住把手拖曳（滑鼠與觸控都可以）。
// 被拖的列緊跟著手指，被越過的列讓出一格（滑動），放開後滑進定位才真正換順序；
// 鍵盤與讀屏使用者用列裡的上移、下移按鈕（由 renderItem 提供），不靠拖曳
export function SortableList<T>({
  label,
  items,
  getKey,
  handleLabel,
  onMove,
  renderItem,
}: SortableListProps<T>) {
  const rows = useRef<Array<HTMLLIElement | null>>([]);
  const [drag, setDrag] = useState<Drag | null>(null);

  // 相鄰兩列的間距（列高加間隙）
  function stepOf(): number {
    const [first, second] = rows.current;
    if (first && second) return second.offsetTop - first.offsetTop;
    return first?.offsetHeight ?? 0;
  }

  function handleMove(event: React.PointerEvent) {
    if (!drag || drag.isSettling) return;
    const { step } = drag;
    if (step === 0) return;
    const delta = clampDelta(event.clientY - drag.startY, drag.from, items.length, step);
    setDrag({ ...drag, delta, target: dragTargetIndex(drag.from, delta, step, items.length) });
  }

  function release() {
    if (!drag || drag.isSettling) return;
    const { from, target } = drag;
    if (prefersStillness()) {
      setDrag(null);
      if (target !== from) onMove(from, target);
      return;
    }
    setDrag({ ...drag, isSettling: true });
    // 滑進定位後才換順序；換完立刻清除位移（此時不用動畫，才不會閃一下）
    setTimeout(() => {
      setDrag(null);
      if (target !== from) onMove(from, target);
    }, SETTLE_MS);
  }

  function styleOf(index: number): React.CSSProperties | undefined {
    if (!drag) return undefined;
    const { step } = drag;
    if (index === drag.from) {
      const offset = drag.isSettling ? (drag.target - drag.from) * step : drag.delta;
      return {
        transform: `translateY(${offset}px)${drag.isSettling ? '' : ' scale(1.02)'}`,
        transition: drag.isSettling ? `transform ${SETTLE_MS}ms ease-out` : 'none',
        zIndex: 10,
      };
    }
    return {
      transform: `translateY(${shiftOf(index, drag.from, drag.target) * step}px)`,
      transition: prefersStillness() ? 'none' : `transform ${SHIFT_MS}ms ease-out`,
    };
  }

  return (
    <ul aria-label={label} className="flex flex-col gap-2">
      {items.map((item, index) => {
        const isDragging = drag?.from === index;
        return (
          <li
            key={getKey(item)}
            ref={(node) => {
              rows.current[index] = node;
            }}
            style={styleOf(index)}
            className={`relative ${isDragging ? 'rounded-card shadow-chip' : ''}`}
          >
            {renderItem(item, index, {
              isDragging,
              handle: (
                <button
                  type="button"
                  aria-label={handleLabel(item)}
                  onPointerDown={(event) => {
                    event.currentTarget.setPointerCapture(event.pointerId);
                    setDrag({
                      from: index,
                      startY: event.clientY,
                      delta: 0,
                      target: index,
                      step: stepOf(),
                      isSettling: false,
                    });
                  }}
                  onPointerMove={handleMove}
                  onPointerUp={release}
                  onPointerCancel={release}
                  className={`focus-ring flex size-11 shrink-0 touch-none items-center justify-center rounded-full text-muted ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    className="size-5"
                    fill="currentColor"
                  >
                    <circle cx="5" cy="3" r="1.5" />
                    <circle cx="11" cy="3" r="1.5" />
                    <circle cx="5" cy="8" r="1.5" />
                    <circle cx="11" cy="8" r="1.5" />
                    <circle cx="5" cy="13" r="1.5" />
                    <circle cx="11" cy="13" r="1.5" />
                  </svg>
                </button>
              ),
            })}
          </li>
        );
      })}
    </ul>
  );
}

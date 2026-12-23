import { useRef, useState, type ReactNode } from 'react';

import { dragTargetIndex } from '../sortable';

type HandleRenderProps = { handle: ReactNode; isDragging: boolean };

type SortableListProps<T> = {
  label: string;
  items: readonly T[];
  getKey: (item: T) => string;
  handleLabel: (item: T) => string;
  onMove: (from: number, to: number) => void;
  renderItem: (item: T, index: number, props: HandleRenderProps) => ReactNode;
};

// 可以拖曳排序的清單：每列有一個把手，按住拖曳（滑鼠與觸控都可以）；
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
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);

  function handleMove(event: React.PointerEvent) {
    if (draggingIndex === null) return;
    const boxes = rows.current.flatMap((row) => {
      if (!row) return [];
      const rect = row.getBoundingClientRect();
      return [{ top: rect.top, height: rect.height }];
    });
    const target = dragTargetIndex(boxes, event.clientY, draggingIndex);
    if (target !== draggingIndex) {
      onMove(draggingIndex, target);
      setDraggingIndex(target);
    }
  }

  return (
    <ul aria-label={label} className="flex flex-col gap-2">
      {items.map((item, index) => (
        <li
          key={getKey(item)}
          ref={(node) => {
            rows.current[index] = node;
          }}
          className={draggingIndex === index ? 'relative z-10 opacity-80 shadow-chip' : undefined}
        >
          {renderItem(item, index, {
            isDragging: draggingIndex === index,
            handle: (
              <button
                type="button"
                aria-label={handleLabel(item)}
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture(event.pointerId);
                  setDraggingIndex(index);
                }}
                onPointerMove={handleMove}
                onPointerUp={() => setDraggingIndex(null)}
                onPointerCancel={() => setDraggingIndex(null)}
                className="focus-ring flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-full text-muted active:cursor-grabbing"
              >
                <svg aria-hidden="true" viewBox="0 0 16 16" className="size-5" fill="currentColor">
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
      ))}
    </ul>
  );
}

import { useState } from 'react';

import { BottomSheet } from '@/components/BottomSheet';
import { SortIcon } from '@/components/icons/SortIcon';
import { zhTW } from '@/locales/zh-TW';

import { SORT_BY, SORT_OPTIONS, splitSort } from '../sort';
import type { SortKey } from '../types';

type SortMenuProps = {
  value: SortKey;
  onChange: (value: SortKey) => void;
};

const copy = zhTW.history.sortSheet;

function labelOf(value: SortKey): string {
  if (value === 'default') return copy.defaultLabel;
  const { by, isAscending } = splitSort(value);
  return `${copy.names[by]} ${isAscending ? '↑' : '↓'}`;
}

// 排序按鈕：按下從下方升起排序面板
export function SortMenu({ value, onChange }: SortMenuProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="pointer-events-auto ml-auto shrink-0">
      <button
        type="button"
        aria-label={`${zhTW.history.sortBy}：${labelOf(value)}`}
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
        className="focus-ring press-bounce flex h-11 w-25 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-surface text-body shadow-chip hover:shadow-hover"
      >
        {labelOf(value)}
        <SortIcon />
      </button>
      {isOpen && (
        <SortSheet
          value={value}
          onCancel={() => setIsOpen(false)}
          onApply={(next) => {
            setIsOpen(false);
            if (next !== value) onChange(next);
          }}
        />
      )}
    </div>
  );
}

type SortSheetProps = {
  value: SortKey;
  onApply: (value: SortKey) => void;
  onCancel: () => void;
};

// 排序方式（Penpot「54_Sort_Sheet」）：按「套用」才生效
function SortSheet({ value, onApply, onCancel }: SortSheetProps) {
  const [draft, setDraft] = useState(() => splitSort(value));

  return (
    <BottomSheet title={zhTW.history.sortBy} closeLabel={copy.close} onCancel={onCancel}>
      <fieldset className="mt-2 border-0 p-0">
        <legend className="text-small font-bold text-muted">{copy.by}</legend>
        {SORT_BY.map((by) => (
          <label
            key={by}
            className="flex h-13 cursor-pointer items-center justify-between border-b border-line font-bold last:border-b-0"
          >
            {copy.names[by]}
            <input
              type="radio"
              name="sort-by"
              checked={draft.by === by}
              onChange={() => setDraft({ ...draft, by })}
              className="focus-ring size-6 cursor-pointer appearance-none rounded-full border-2 border-primary checked:bg-primary checked:shadow-[inset_0_0_0_4px_var(--color-surface)]"
            />
          </label>
        ))}
      </fieldset>
      <fieldset className="mt-4 border-0 p-0">
        <legend className="mb-1.5 text-small font-bold text-muted">{copy.order}</legend>
        <div className="grid grid-cols-2 gap-2.5">
          {[false, true].map((isAscending) => (
            <button
              key={String(isAscending)}
              type="button"
              aria-pressed={draft.isAscending === isAscending}
              onClick={() => setDraft({ ...draft, isAscending })}
              className={`focus-ring press-bounce h-10 cursor-pointer rounded-full border-2 border-primary text-small font-bold whitespace-nowrap ${draft.isAscending === isAscending ? 'bg-primary text-surface' : 'bg-surface'}`}
            >
              {(isAscending ? copy.ascending : copy.descending)[draft.by]}
            </button>
          ))}
        </div>
      </fieldset>
      <button
        type="button"
        onClick={() => onApply(SORT_OPTIONS[draft.by][draft.isAscending ? 'asc' : 'desc'])}
        className="focus-ring press-bounce mx-auto mt-6 block h-13 w-4/5 cursor-pointer rounded-full border-2 border-primary bg-lime text-button"
      >
        {copy.apply}
      </button>
    </BottomSheet>
  );
}

import { useState } from 'react';

import { BottomSheet } from '@/components/BottomSheet';
import { zhTW } from '@/locales/zh-TW';

import type { BadgeCategory } from '../types';

export const BADGE_CATEGORIES: BadgeCategory[] = ['count', 'streak', 'limited'];

type BadgeFilterSheetProps = {
  // 選中的類型；空陣列代表全部
  categories: BadgeCategory[];
  onApply: (categories: BadgeCategory[]) => void;
  onCancel: () => void;
};

const copy = zhTW.badge;

const CHIP_CLASS =
  'focus-ring press-bounce h-10 cursor-pointer rounded-full border-2 border-primary px-3 text-small font-bold whitespace-nowrap';

// 篩選條件：徽章類型（次數累積、連續達成、期間限定），按「套用篩選」才生效
export function BadgeFilterSheet({ categories, onApply, onCancel }: BadgeFilterSheetProps) {
  const [draft, setDraft] = useState(categories);
  const toggle = (value: BadgeCategory) => {
    const next = draft.includes(value) ? draft.filter((item) => item !== value) : [...draft, value];
    // 三種都選等於全部
    setDraft(next.length === BADGE_CATEGORIES.length ? [] : next);
  };

  return (
    <BottomSheet
      title={copy.filterSheet.title}
      closeLabel={copy.filterSheet.close}
      onCancel={onCancel}
    >
      <fieldset className="mt-2 border-0 p-0">
        <legend className="mb-1.5 text-small font-bold text-muted">
          {copy.filterSheet.category}
        </legend>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={draft.length === 0}
            onClick={() => setDraft([])}
            className={`${CHIP_CLASS} ${draft.length === 0 ? 'bg-primary text-surface' : 'bg-surface'}`}
          >
            {copy.filterSheet.allCategories}
          </button>
          {BADGE_CATEGORIES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={draft.includes(value)}
              onClick={() => toggle(value)}
              className={`${CHIP_CLASS} ${draft.includes(value) ? 'bg-sky' : 'bg-surface'}`}
            >
              {copy.category[value]}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="mt-6 flex gap-3">
        <button
          type="button"
          onClick={() => setDraft([])}
          className="focus-ring press-bounce h-13 flex-1 cursor-pointer rounded-full border-2 border-primary bg-surface text-button"
        >
          {copy.filterSheet.reset}
        </button>
        <button
          type="button"
          onClick={() => onApply(draft)}
          className="focus-ring press-bounce h-13 flex-[2] cursor-pointer rounded-full border-2 border-primary bg-lime text-button"
        >
          {copy.filterSheet.apply}
        </button>
      </div>
    </BottomSheet>
  );
}

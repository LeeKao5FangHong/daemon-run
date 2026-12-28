import { useState } from 'react';

import { ChevronRightIcon } from '@/components/icons/ChevronRightIcon';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { zhTW } from '@/locales/zh-TW';

import { TABLIST_CLASS, tabClass } from './folderTab';
import { NewOutfitAlert } from './NewOutfitAlert';

export type WardrobeTab = 'color' | 'face' | 'hat' | 'accessory' | 'sock' | 'special';

export const WARDROBE_TABS: readonly WardrobeTab[] = [
  'color',
  'face',
  'hat',
  'accessory',
  'sock',
  'special',
];

const text = zhTW.character.wardrobe;

// 手機版一頁最多三個分頁，其餘用左右箭頭切到下一頁（第一頁顏色、面飾、帽子，第二頁配件、襪子、特殊）
const PAGE_SIZE = 3;
const PAGE_COUNT = Math.ceil(WARDROBE_TABS.length / PAGE_SIZE);
const pageOf = (tab: WardrobeTab) => Math.floor(WARDROBE_TABS.indexOf(tab) / PAGE_SIZE);

function PageArrow({
  direction,
  isDisabled,
  onClick,
}: {
  direction: 'prev' | 'next';
  isDisabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={direction === 'prev' ? text.prevTabs : text.nextTabs}
      disabled={isDisabled}
      onClick={onClick}
      className="focus-ring press-bounce mb-2 flex size-8 flex-none cursor-pointer items-center justify-center rounded-full border-2 border-primary bg-surface text-primary disabled:cursor-not-allowed disabled:border-disabled-line disabled:text-disabled-text"
    >
      <ChevronRightIcon className={`size-4 ${direction === 'prev' ? 'rotate-180' : ''}`} />
    </button>
  );
}

type WardrobeTabsProps = {
  tab: WardrobeTab;
  onChange: (tab: WardrobeTab) => void;
  // 分頁內容區的 id，tab 用 aria-controls 指向它
  panelId: string;
  // 有新獲得服裝的分頁，分頁右上角加紅色「!」
  newTabs?: ReadonlySet<WardrobeTab>;
};

// 顏色、面飾、帽子、配件、襪子分頁（角色衣櫃）。目前的分頁用底線與粗體，不只靠顏色
export function WardrobeTabs({ tab, onChange, panelId, newTabs }: WardrobeTabsProps) {
  const isMobile = useMediaQuery('(max-width: 1023px)');
  const [page, setPage] = useState(() => pageOf(tab));
  // 分頁從別處切換（例如網址）時，跟著翻到那一頁
  const [lastTab, setLastTab] = useState(tab);
  if (tab !== lastTab) {
    setLastTab(tab);
    setPage(pageOf(tab));
  }
  const visible = isMobile
    ? WARDROBE_TABS.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
    : WARDROBE_TABS;

  return (
    <div className="relative z-10 -mb-5.5 flex items-end gap-2">
      {isMobile && (
        <PageArrow direction="prev" isDisabled={page === 0} onClick={() => setPage(page - 1)} />
      )}
      <div
        role="tablist"
        aria-label={text.tabsLabel}
        className={`${TABLIST_CLASS} mb-0! min-w-0 flex-1`}
      >
        {visible.map((key) => {
          const isSelected = key === tab;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              id={`wardrobe-tab-${key}`}
              aria-selected={isSelected}
              aria-controls={panelId}
              onClick={() => onChange(key)}
              // 手機版每個分頁固定佔三分之一寬，最後一頁不足三個時靠左，空出沒用到的位置
              className={`${tabClass(isSelected, !isMobile)} ${isMobile ? 'flex-[0_0_33.3333%]!' : ''}`}
            >
              {text.tabs[key]}
              {newTabs?.has(key) && (
                <NewOutfitAlert position="top-1.5 right-2" sizeClass="size-6" />
              )}
            </button>
          );
        })}
      </div>
      {isMobile && (
        <PageArrow
          direction="next"
          isDisabled={page === PAGE_COUNT - 1}
          onClick={() => setPage(page + 1)}
        />
      )}
    </div>
  );
}

import { zhTW } from '@/locales/zh-TW';

import { TABLIST_CLASS, tabClass } from './folderTab';
import { NewOutfitAlert } from './NewOutfitAlert';

export type WardrobeTab = 'color' | 'face' | 'hat' | 'accessory';

export const WARDROBE_TABS: readonly WardrobeTab[] = ['color', 'face', 'hat', 'accessory'];

const text = zhTW.character.wardrobe;

type WardrobeTabsProps = {
  tab: WardrobeTab;
  onChange: (tab: WardrobeTab) => void;
  // 分頁內容區的 id，tab 用 aria-controls 指向它
  panelId: string;
  // 有新獲得服裝的分頁，分頁右上角加紅色「!」
  newTabs?: ReadonlySet<WardrobeTab>;
};

// 顏色、面飾、帽子、配件分頁（角色衣櫃）。目前的分頁用底線與粗體，不只靠顏色
export function WardrobeTabs({ tab, onChange, panelId, newTabs }: WardrobeTabsProps) {
  return (
    <div role="tablist" aria-label={text.tabsLabel} className={TABLIST_CLASS}>
      {WARDROBE_TABS.map((key) => {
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
            className={tabClass(isSelected, 'cream')}
          >
            {text.tabs[key]}
            {newTabs?.has(key) && <NewOutfitAlert position="top-1.5 right-2" sizeClass="size-6" />}
          </button>
        );
      })}
    </div>
  );
}

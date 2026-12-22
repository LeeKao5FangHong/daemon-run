import { useState, type ReactNode } from 'react';

import { CloseIcon } from '@/components/icons/CloseIcon';
import { SearchIcon } from '@/components/icons/SearchIcon';
import { Switch } from '@/components/Switch';
import { zhTW } from '@/locales/zh-TW';

import type { AccessoryCategory, AccessoryEntry, ColorEntry } from '../types';
import { ShopItemCard } from './ShopItemCard';

const text = zhTW.shop;

type Ownership = 'all' | 'unowned';
const OWNERSHIPS: readonly Ownership[] = ['all', 'unowned'];
type Category = 'color' | AccessoryCategory;
const CATEGORIES: readonly Category[] = ['color', 'face', 'hat', 'accessory'];
// 排序時顏色放在配件後面：預設畫面先看到可以買的服飾
const SORT_ORDER: readonly Category[] = ['face', 'hat', 'accessory', 'color'];

// 排序：可購買 > 未獲得（未解鎖）> 已擁有
const stateRank = (item: AccessoryEntry | ColorEntry) =>
  item.isOwned ? 2 : 'hex' in item || item.acquire === 'unlock' ? 1 : 0;

const categoryOf = (item: AccessoryEntry | ColorEntry): Category =>
  'hex' in item ? 'color' : item.category;

type ChipProps = { isSelected: boolean; onClick: () => void; children: ReactNode };

function Chip({ isSelected, onClick, children }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={onClick}
      className={`focus-ring press-bounce min-h-9 cursor-pointer rounded-full border-2 border-primary px-3 text-small whitespace-nowrap ${isSelected ? 'bg-lime font-bold night:text-ink' : 'bg-surface night:text-white'}`}
    >
      {children}
    </button>
  );
}

type ShopOutfitTabProps = {
  items: readonly AccessoryEntry[];
  colors: readonly ColorEntry[];
  onBuy: (item: AccessoryEntry) => void;
};

// 購買服飾（FR-SHOP-02）：擁有狀態與類別兩組篩選（暫定，規格只有類別），卡片格狀排列，360 px 為 2 欄（NFR-COM-05）
export function ShopOutfitTab({ items, colors, onBuy }: ShopOutfitTabProps) {
  const [ownership, setOwnership] = useState<Ownership>('all');
  // null 表示不限類別；再按一次選中的類別就取消
  const [category, setCategory] = useState<Category | null>(null);
  const [keyword, setKeyword] = useState('');
  const [hideOwned, setHideOwned] = useState(false);
  const trimmed = keyword.trim().toLowerCase();
  const shown = [...items, ...colors]
    .filter((item) => !item.isOwned || (ownership === 'all' && !hideOwned))
    .filter((item) => category === null || categoryOf(item) === category)
    .filter((item) => trimmed === '' || item.name.toLowerCase().includes(trimmed))
    // 可購買、未獲得、已擁有依序排；同狀態先依類別，再依 sortOrder
    .toSorted(
      (a, b) =>
        stateRank(a) - stateRank(b) ||
        SORT_ORDER.indexOf(categoryOf(a)) - SORT_ORDER.indexOf(categoryOf(b)) ||
        a.sortOrder - b.sortOrder,
    );

  return (
    <div className="flex flex-col gap-4">
      {/* 手機：搜尋一行／擁有狀態與最右的開關一行／類別靠左一行。
          電腦：搜尋與開關一行／擁有狀態靠左、類別靠右一行 */}
      <div className="grid grid-cols-[1fr_auto] items-center gap-2 lg:grid-cols-[1fr_auto_auto]">
        {/* 搜尋框樣式同徽章成就：白色圓角、淺陰影、聚焦時綠框；有字時右邊多一個清除鈕 */}
        <div className="col-span-2 row-start-1 mb-2 flex h-11 min-w-0 items-center gap-1 rounded-full border-2 border-transparent bg-surface pr-1.5 pl-3 shadow-chip focus-within:border-green-deep focus-within:bg-surface-hover night:focus-within:border-sky">
          <SearchIcon />
          <input
            type="search"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            aria-label={text.search}
            placeholder={text.searchPlaceholder}
            className="min-w-0 flex-1 bg-transparent text-body text-input-text placeholder:text-muted/70 focus:outline-hidden [&::-webkit-search-cancel-button]:hidden"
          />
          {keyword !== '' && (
            <button
              type="button"
              aria-label={text.clearSearch}
              onClick={() => setKeyword('')}
              className="focus-ring flex size-8 cursor-pointer items-center justify-center rounded-full"
            >
              <CloseIcon className="size-5" />
            </button>
          )}
        </div>
        <div className="col-start-2 row-start-2 justify-self-end lg:col-start-3 lg:row-start-1">
          <Switch label={text.hideOwned} isCompact isChecked={hideOwned} onChange={setHideOwned} />
        </div>
        <fieldset
          aria-label={text.ownershipLabel}
          className="col-start-1 row-start-2 m-0 flex gap-1 border-0 p-0"
        >
          {OWNERSHIPS.map((key) => (
            <Chip
              key={key}
              // 「全部」同時取消類別篩選；選了類別時它就不是選中狀態
              isSelected={key === ownership && (key !== 'all' || category === null)}
              onClick={() => {
                setOwnership(key);
                if (key === 'all') setCategory(null);
              }}
            >
              {text.ownership[key]}
            </Chip>
          ))}
        </fieldset>
        <fieldset
          aria-label={text.filterLabel}
          className="col-span-2 row-start-3 m-0 flex gap-1 border-0 p-0 lg:col-start-2 lg:row-start-2 lg:justify-self-end"
        >
          {CATEGORIES.map((key) => (
            <Chip
              key={key}
              isSelected={key === category}
              onClick={() => setCategory(key === category ? null : key)}
            >
              {text.filters[key]}
            </Chip>
          ))}
        </fieldset>
      </div>
      {shown.length === 0 ? (
        <p className="py-10 text-center text-body text-muted">{text.empty}</p>
      ) : (
        // 預設兩行，高度固定；商品更多時往右滑。窄手機兩欄置中，較寬時左右各留一點點，不要出現大片空白
        <ul className="grid auto-cols-[8.5rem] auto-rows-[9.5rem] grid-flow-col grid-rows-2 gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain p-1 pb-3 h-[23.5rem] max-sm:px-[clamp(0.25rem,calc((100%-17.5rem)/2),0.75rem)]">
          {shown.map((item) => (
            <li key={item.id} className="flex">
              <ShopItemCard item={item} onBuy={onBuy} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

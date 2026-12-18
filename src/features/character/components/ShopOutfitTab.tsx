import { useState } from 'react';

import { CloseIcon } from '@/components/icons/CloseIcon';
import { SearchIcon } from '@/components/icons/SearchIcon';
import { zhTW } from '@/locales/zh-TW';

import type { AccessoryCategory, AccessoryEntry } from '../types';
import { ShopItemCard } from './ShopItemCard';

const text = zhTW.shop;

type Filter = 'all' | AccessoryCategory;
const FILTERS: readonly Filter[] = ['all', 'face', 'hat', 'accessory'];

type ShopOutfitTabProps = {
  items: readonly AccessoryEntry[];
  onBuy: (item: AccessoryEntry) => void;
};

// 購買服飾（FR-SHOP-02）：類別篩選加卡片格狀排列，360 px 為 2 欄（NFR-COM-05）
export function ShopOutfitTab({ items, onBuy }: ShopOutfitTabProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const [keyword, setKeyword] = useState('');
  const trimmed = keyword.trim().toLowerCase();
  const shown = items
    .filter((item) => filter === 'all' || item.category === filter)
    .filter((item) => trimmed === '' || item.name.toLowerCase().includes(trimmed))
    // 已擁有的排最後；其餘先依類別（面飾、帽子、配件），再依 sortOrder
    .toSorted(
      (a, b) =>
        Number(a.isOwned) - Number(b.isOwned) ||
        FILTERS.indexOf(a.category) - FILTERS.indexOf(b.category) ||
        a.sortOrder - b.sortOrder,
    );

  return (
    <div className="flex flex-col gap-4">
      {/* 搜尋框樣式同徽章成就：白色圓角、淺陰影、聚焦時綠框；有字時右邊多一個清除鈕 */}
      <div className="flex h-11 min-w-0 items-center gap-1 rounded-full border-2 border-transparent bg-surface pr-1.5 pl-3 shadow-chip focus-within:border-green-deep focus-within:bg-surface-hover night:focus-within:border-sky">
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
      {/* 預設兩行，高度固定；商品更多時往右滑 */}
      <fieldset
        aria-label={text.filterLabel}
        className="m-0 flex min-w-0 flex-wrap gap-2 border-0 p-0"
      >
        {FILTERS.map((key) => {
          const isSelected = key === filter;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setFilter(key)}
              className={`focus-ring press-bounce min-h-9 cursor-pointer rounded-full border-2 border-primary px-4 text-small ${isSelected ? 'bg-lime font-bold night:text-ink' : 'bg-surface night:text-white'}`}
            >
              {text.filters[key]}
            </button>
          );
        })}
      </fieldset>
      {shown.length === 0 ? (
        <p className="py-10 text-center text-body text-muted">{text.empty}</p>
      ) : (
        <ul className="grid auto-cols-[8.5rem] auto-rows-[9.5rem] grid-flow-col grid-rows-2 gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain p-1 pb-3 h-[23.5rem] max-sm:px-[max(0.25rem,calc((100%-17.5rem)/2))]">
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

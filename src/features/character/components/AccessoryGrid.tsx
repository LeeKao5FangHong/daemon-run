import { useState, type ReactNode } from 'react';

import { CheckIcon } from '@/components/icons/CheckIcon';
import { LockIcon } from '@/components/icons/LockIcon';
import { BadgeNewMark } from '@/features/badge';
import { zhTW } from '@/locales/zh-TW';

import { useSeenOnNextPick } from '../hooks/useNewOutfitSeen';
import type { AccessoryEntry } from '../types';
import { AccessoryThumb } from './AccessoryThumb';
import { WardrobeStrip } from './WardrobeStrip';
import { LockedDetail } from './LockedDetail';

const text = zhTW.character;

type AccessoryGridProps = {
  // 同一個類別的配件
  items: readonly AccessoryEntry[];
  // null 是「不佩戴」
  selectedId: string | null;
  onSelect: (accessoryId: string | null) => void;
  // 試穿中的配件（只在預覽上，不算已選擇、不會儲存）
  tryOnId: string | null;
  // 解鎖條件那一列最右邊的按鈕（重置、儲存）
  footer?: ReactNode;
  // 新獲得、還沒在衣櫃看過的配件，卡片上加 NEW
  newIds?: ReadonlySet<string>;
  onTryOn: (accessoryId: string | null) => void;
};

type AccessoryCardProps = {
  name: string;
  status: string;
  isSelected: boolean;
  isTryingOn?: boolean;
  isLocked?: boolean;
  isNew?: boolean;
  thumb: React.ReactNode;
  onClick: () => void;
};

// 單一配件：已擁有可選，未擁有顯示鎖頭與取得方式（FR-CHAR-08）
function AccessoryCard({
  name,
  status,
  isSelected,
  isTryingOn = false,
  isLocked = false,
  isNew = false,
  thumb,
  onClick,
}: AccessoryCardProps) {
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={onClick}
      className={`focus-ring press-bounce relative flex h-full w-full cursor-pointer flex-col items-center gap-1.5 rounded-card border-2 bg-surface p-3 shadow-card ${isSelected ? 'border-primary' : isTryingOn ? 'border-dashed border-primary' : 'border-line'}`}
    >
      <span className={`flex h-14 items-center justify-center ${isLocked ? 'opacity-50' : ''}`}>
        {thumb}
      </span>
      {isNew && (
        <>
          <BadgeNewMark className="size-9" style={{ animationDelay: '0s' }} />
          <span className="sr-only">{text.newOutfit}</span>
        </>
      )}
      {isLocked && <LockIcon className="absolute top-2 right-2 size-4" />}
      {isSelected && <CheckIcon className="absolute top-2 right-2 size-5" />}
      <span className="text-small font-bold">{name}</span>
      <span className="min-h-5 text-center text-caption text-muted">{status}</span>
    </button>
  );
}

// 配件格狀排列（FR-CHAR-05、06）：第一格固定是「不佩戴」，其後是這個類別的所有配件
export function AccessoryGrid({
  items,
  selectedId,
  onSelect,
  tryOnId,
  onTryOn,
  footer,
  newIds,
}: AccessoryGridProps) {
  const [inspectedId, setInspectedId] = useState<string>();
  const pick = useSeenOnNextPick();
  const inspected = items.find((item) => item.id === inspectedId && !item.isOwned);

  return (
    <div className="flex flex-col gap-1">
      {/* 解鎖條件在卡片上方、重置與儲存在最下面；沒有條件時也保留高度，視窗不會跳動 */}
      <div className="h-10">
        {inspected && <LockedDetail name={inspected.name} item={inspected} />}
      </div>
      <WardrobeStrip>
        <li>
          <AccessoryCard
            name={text.notWearing}
            status={selectedId === null ? text.wardrobe.selected : ''}
            isSelected={selectedId === null}
            thumb={
              <svg aria-hidden="true" viewBox="0 0 44 44" className="size-11" fill="none">
                <circle
                  cx="22"
                  cy="22"
                  r="17"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeDasharray="5 4"
                />
                <path
                  d="M10 34L34 10"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>
            }
            onClick={() => {
              pick(null);
              setInspectedId(undefined);
              onTryOn(null);
              onSelect(null);
            }}
          />
        </li>
        {/* 已擁有的排前面、未解鎖的在最後；「不佩戴」永遠是第一格 */}
        {[...items]
          .toSorted((a, b) => Number(b.isOwned) - Number(a.isOwned) || a.sortOrder - b.sortOrder)
          .map((item) => {
            const isSelected = item.id === selectedId;
            const isTryingOn = !isSelected && item.id === tryOnId;
            const status = isSelected
              ? text.wardrobe.selected
              : isTryingOn
                ? text.wardrobe.tryingOn
                : item.isOwned
                  ? text.wardrobe.owned
                  : item.acquire === 'purchase' &&
                      item.price !== null &&
                      item.priceCurrency !== null
                    ? text.price(item.price, item.priceCurrency)
                    : text.wardrobe.locked;
            return (
              <li key={item.id}>
                <AccessoryCard
                  name={item.name}
                  status={status}
                  isSelected={isSelected}
                  isTryingOn={isTryingOn}
                  isLocked={!item.isOwned}
                  isNew={newIds?.has(item.id)}
                  thumb={<AccessoryThumb accessoryId={item.id} />}
                  onClick={() => {
                    pick(item.id);
                    if (item.isOwned) {
                      setInspectedId(undefined);
                      onTryOn(null);
                      onSelect(item.id);
                    } else if (item.id === tryOnId) {
                      // 再點一次取消試穿
                      setInspectedId(undefined);
                      onTryOn(null);
                    } else {
                      setInspectedId(item.id);
                      onTryOn(item.id);
                    }
                  }}
                />
              </li>
            );
          })}
      </WardrobeStrip>
      <div className="mt-1 flex h-10 items-center justify-end gap-3">{footer}</div>
    </div>
  );
}

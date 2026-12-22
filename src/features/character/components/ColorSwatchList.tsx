import { useState, type ReactNode } from 'react';

import { CheckIcon } from '@/components/icons/CheckIcon';
import { LockIcon } from '@/components/icons/LockIcon';
import { BadgeNewMark } from '@/features/badge';
import { cssColor } from '@/components/mascotLook';
import { zhTW } from '@/locales/zh-TW';

import { useSeenOnNextPick } from '../hooks/useNewOutfitSeen';
import type { ColorEntry } from '../types';
import { CoinAmount } from './CoinAmount';
import { LockedDetail } from './LockedDetail';
import { WardrobeStrip } from './WardrobeStrip';

const text = zhTW.character.wardrobe;

type ColorSwatchListProps = {
  colors: readonly ColorEntry[];
  selectedId: string;
  onSelect: (colorId: string) => void;
  // 試穿中的顏色（只在預覽上，不算已選擇、不會儲存）
  tryOnId: string | null;
  // 解鎖條件那一列最右邊的按鈕（重置、儲存）
  footer?: ReactNode;
  // 新獲得、還沒點選過的顏色，卡片上加 NEW
  newIds?: ReadonlySet<string>;
  onTryOn: (colorId: string | null) => void;
};

// 顏色選擇（FR-CHAR-04）。特殊顏色擁有後才能選；沒擁有的點了顯示條件、價格與「購買」，不會選取
export function ColorSwatchList({
  colors,
  selectedId,
  onSelect,
  tryOnId,
  onTryOn,
  footer,
  newIds,
}: ColorSwatchListProps) {
  const [inspectedId, setInspectedId] = useState<string>();
  const pick = useSeenOnNextPick();
  const inspected = colors.find((color) => color.id === inspectedId && !color.isOwned);

  return (
    <div className="flex flex-col gap-1">
      {/* 取得方式在卡片上方、重置與儲存在最下面；沒有條件時也保留高度，視窗不會跳動 */}
      <div className="h-10">
        {inspected && <LockedDetail name={inspected.name} item={inspected} />}
      </div>
      <WardrobeStrip>
        {[...colors]
          .toSorted((a, b) => Number(b.isOwned) - Number(a.isOwned) || a.sortOrder - b.sortOrder)
          .map((color) => {
            const isSelected = color.id === selectedId;
            const isTryingOn = !isSelected && color.id === tryOnId;
            return (
              <li key={color.id}>
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    pick(color.id);
                    if (color.isOwned) {
                      setInspectedId(undefined);
                      onTryOn(null);
                      onSelect(color.id);
                    } else if (isTryingOn) {
                      setInspectedId(undefined);
                      onTryOn(null);
                    } else {
                      setInspectedId(color.id);
                      onTryOn(color.id);
                    }
                  }}
                  className={`focus-ring press-bounce relative flex h-full w-full cursor-pointer flex-col items-center gap-1.5 rounded-card border-2 bg-surface p-3 shadow-card ${isSelected ? 'border-primary' : isTryingOn ? 'border-dashed border-primary' : 'border-line'}`}
                >
                  {/* 版面和配件卡片完全一樣：圖在 h-14 的區塊、名稱、狀態；勾與鎖在右上角 */}
                  <span className="relative flex h-14 items-center justify-center">
                    {/* 跟商店一樣：未擁有的半透明色票墊白底、框線維持深藍，深色模式的色調才不會變灰 */}
                    {!color.isOwned && (
                      <span aria-hidden="true" className="absolute size-12 rounded-full bg-white" />
                    )}
                    <span
                      aria-hidden="true"
                      style={{ background: cssColor(color.hex) }}
                      className={`relative size-12 rounded-full border-2 border-primary ${color.isOwned ? '' : 'opacity-50 night:border-ink'}`}
                    />
                  </span>
                  {newIds?.has(color.id) && (
                    <>
                      <BadgeNewMark className="size-9" style={{ animationDelay: '0s' }} />
                      <span className="sr-only">{zhTW.character.newOutfit}</span>
                    </>
                  )}
                  {!color.isOwned && <LockIcon className="absolute top-2 right-2 size-4" />}
                  {isSelected && <CheckIcon className="absolute top-2 right-2 size-5" />}
                  <span className="text-small font-bold">{color.name}</span>
                  {/* 狀態用文字，不只靠顏色（NFR-COM-06） */}
                  <span className="min-h-5 text-center text-caption text-muted">
                    {isSelected ? (
                      text.selected
                    ) : isTryingOn ? (
                      text.tryingOn
                    ) : color.isOwned ? (
                      text.owned
                    ) : color.price !== null ? (
                      <CoinAmount amount={color.price} iconClassName="size-4" />
                    ) : (
                      text.locked
                    )}
                  </span>
                </button>
              </li>
            );
          })}
      </WardrobeStrip>
      <div className="mt-1 flex h-10 items-center justify-end gap-3">{footer}</div>
    </div>
  );
}

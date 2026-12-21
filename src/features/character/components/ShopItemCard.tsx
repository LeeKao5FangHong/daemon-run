import { useState } from 'react';

import { CheckIcon } from '@/components/icons/CheckIcon';
import { LockIcon } from '@/components/icons/LockIcon';
import { cssColor } from '@/components/mascotLook';
import { zhTW } from '@/locales/zh-TW';

import type { AccessoryEntry, ColorEntry } from '../types';
import { unlockConditionText } from '../unlockText';
import { CoinAmount } from './CoinAmount';
import { AccessoryThumb } from './AccessoryThumb';
import { UnlockDetailModal } from './UnlockDetailModal';

const text = zhTW.shop.card;

type ShopItemCardProps = {
  // 顏色和配件共用同一種卡片；顏色在角色衣櫃購買，商店只顯示取得方式
  item: AccessoryEntry | ColorEntry;
  onBuy: (item: AccessoryEntry) => void;
};

// 單品圖；顏色畫成色票
function ItemThumb({
  item,
  className,
  isLarge,
}: {
  item: ShopItemCardProps['item'];
  className?: string;
  // 詳情視窗裡放大顯示
  isLarge?: boolean;
}) {
  if ('hex' in item) {
    return (
      <span className={`flex items-center justify-center ${isLarge ? '' : 'h-16'}`}>
        <span
          aria-hidden="true"
          style={{ background: cssColor(item.hex) }}
          className={`${isLarge ? 'size-40' : 'size-12'} rounded-full border-2 border-primary ${className ?? ''}`}
        />
      </span>
    );
  }
  const size = isLarge ? 'size-52' : 'h-16 w-auto';
  return <AccessoryThumb accessoryId={item.id} className={`${size} ${className ?? ''}`} />;
}

// 每張卡片都是同樣四格、固定高度：圖、名稱、價格或狀態、按鈕（沒有按鈕也留位置），各卡片才會對齊
const nameRow = 'h-5 w-full truncate text-center text-small font-bold';
const infoRow = 'flex h-6 items-center justify-center gap-1';
const actionRow = <span aria-hidden="true" className="h-8 shrink-0" />;

const frame =
  'flex w-full flex-col items-center gap-1 rounded-card border-2 bg-surface p-3 shadow-card';

// 未擁有的特殊顏色：卡片顯示價格，條件與進度按「查看條件」才看（在角色衣櫃購買）
function LockedCard({ item }: { item: ColorEntry }) {
  const [isOpen, setOpen] = useState(false);

  return (
    <div className={`${frame} border-line`}>
      <div className="relative flex h-16 shrink-0 items-center justify-center">
        {/* 深色模式也跟淺色一樣：半透明色票墊白底、深藍框線與鎖頭，色調才不會變灰 */}
        <span aria-hidden="true" className="absolute size-12 rounded-full bg-white" />
        <ItemThumb item={item} className="relative opacity-40 night:border-ink" />
        <LockIcon className="absolute size-7 night:text-ink" />
      </div>
      <p className={nameRow}>{item.name}</p>
      {/* 價格跟配件卡片一樣用荷包蛋圖示加數字 */}
      <p className={`${infoRow} text-small`}>
        {item.price !== null ? <CoinAmount amount={item.price} /> : text.locked}
      </p>
      <button
        type="button"
        aria-label={`${text.viewCondition} ${item.name}`}
        onClick={() => setOpen(true)}
        className="focus-ring press-bounce h-8 shrink-0 cursor-pointer rounded-full border-2 border-primary bg-lime px-3 text-caption font-bold whitespace-nowrap night:text-ink"
      >
        {text.viewCondition}
      </button>
      {isOpen && (
        <UnlockDetailModal
          name={item.name}
          picture={<ItemThumb item={item} isLarge />}
          unlockRule={item.unlockRule}
          progress={item.progress}
          price={item.price}
          note={text.buyInWardrobe}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}

// 單一商品（FR-SHOP-03）：可購買（荷包蛋價格，目標款另標示免費獲得的條件）、已擁有兩種狀態；
// 顏色在角色衣櫃購買。狀態都有文字，不只靠顏色（NFR-COM-06）
export function ShopItemCard({ item, onBuy }: ShopItemCardProps) {
  if (item.isOwned) {
    // 已擁有：整張卡片停用，蓋上一層灰色遮罩，「已擁有」標籤在最上層
    return (
      <div aria-disabled="true" className={`${frame} relative cursor-not-allowed border-line`}>
        <ItemThumb item={item} />
        <p className={nameRow}>{item.name}</p>
        <span aria-hidden="true" className={infoRow} />
        {actionRow}
        <span className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-card bg-disabled/75">
          <span className="flex items-center gap-1 rounded-full border-2 border-primary bg-surface px-3 py-1 text-small font-bold">
            <CheckIcon className="size-4" />
            {text.owned}
          </span>
        </span>
      </div>
    );
  }

  if ('hex' in item) return <LockedCard item={item} />;

  return (
    <button
      type="button"
      aria-label={`${text.buy} ${item.name}`}
      onClick={() => onBuy(item)}
      className={`${frame} focus-ring press-bounce cursor-pointer border-primary hover:shadow-hover`}
    >
      <ItemThumb item={item} />
      <span className={nameRow}>{item.name}</span>
      <span className={`${infoRow} text-small font-bold tabular-nums`}>
        <CoinAmount amount={item.price} />
      </span>
      {/* 目標款：免費獲得的條件（第一階段不顯示進度）；基本款留空 */}
      {item.unlockRule ? (
        <span className="flex h-8 w-full shrink-0 items-center justify-center text-center text-caption leading-tight text-muted">
          <span className="line-clamp-2">
            {zhTW.character.unlock.condition(unlockConditionText(item.unlockRule))}
          </span>
        </span>
      ) : (
        actionRow
      )}
    </button>
  );
}

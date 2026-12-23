import { useState } from 'react';

import { CheckIcon } from '@/components/icons/CheckIcon';
import { LockIcon } from '@/components/icons/LockIcon';
import { cssColor } from '@/components/mascotLook';
import { zhTW } from '@/locales/zh-TW';

import type { AccessoryEntry, ColorEntry } from '../types';
import { AccessoryThumb } from './AccessoryThumb';
import { CoinAmount } from './CoinAmount';
import { UnlockDetailModal } from './UnlockDetailModal';

const text = zhTW.shop.card;

type ShopItemCardProps = {
  // 顏色和配件共用同一種卡片
  item: AccessoryEntry | ColorEntry;
  onBuy: (item: AccessoryEntry | ColorEntry) => void;
};

// 單品圖；顏色畫成色票。未擁有時跟角色衣櫃一樣半透明（isFaded）
function ItemThumb({
  item,
  isFaded = false,
  isLarge = false,
}: {
  item: ShopItemCardProps['item'];
  isFaded?: boolean;
  // 條件詳情裡放大顯示
  isLarge?: boolean;
}) {
  if ('hex' in item) {
    return (
      <span className={`relative flex items-center justify-center ${isLarge ? '' : 'h-14'}`}>
        {/* 半透明色票墊白底、框線維持深藍：深色模式的色調才跟淺色一樣，不會變灰 */}
        {isFaded && <span aria-hidden="true" className="absolute size-12 rounded-full bg-white" />}
        <span
          aria-hidden="true"
          style={{ background: cssColor(item.hex) }}
          className={`relative ${isLarge ? 'size-40' : 'size-12'} rounded-full border-2 border-primary ${isFaded ? 'opacity-50 night:border-ink' : ''}`}
        />
      </span>
    );
  }
  return (
    <AccessoryThumb
      accessoryId={item.id}
      className={`${isLarge ? 'size-52' : 'h-14 w-auto'} ${isFaded ? 'opacity-50' : ''}`}
    />
  );
}

// 每張卡片都是同樣四格、固定高度：圖、名稱、價格或狀態、「查看條件」（沒有也留位置），各卡片才會對齊。
// 高度合計剛好是格子的 9.5rem（內距 16 + 圖 56 + 間距 12 + 名稱 20 + 價格 20 + 按鈕 28），每格都不能被壓縮
const nameRow = 'h-5 w-full shrink-0 truncate text-center text-small leading-5 font-bold';
const infoRow = 'flex h-5 shrink-0 items-center justify-center gap-1';
const actionRow = <span aria-hidden="true" className="h-7 shrink-0" />;

const frame =
  'relative flex w-full flex-col items-center gap-1 rounded-card border-2 bg-surface p-2 shadow-card';

// 單一商品（FR-SHOP-03）：可購買（荷包蛋價格，目標款另標示免費獲得的條件）、已擁有兩種狀態。
// 未擁有的跟角色衣櫃一樣：圖半透明、右上角小鎖頭，不遮住商品。狀態都有文字，不只靠顏色（NFR-COM-06）
export function ShopItemCard({ item, onBuy }: ShopItemCardProps) {
  if (item.isOwned) {
    // 已擁有：整張卡片停用，蓋上一層灰色遮罩，「已擁有」標籤在最上層
    return (
      <div aria-disabled="true" className={`${frame} cursor-not-allowed border-line`}>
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

  return <BuyCard item={item} onBuy={onBuy} />;
}

// 未擁有：點卡片打開購買視窗；目標款另有「查看條件」，打開條件、進度與價格的說明小卡
function BuyCard({ item, onBuy }: ShopItemCardProps) {
  const [isConditionOpen, setConditionOpen] = useState(false);

  return (
    <div className={`${frame} border-primary hover:shadow-hover`}>
      {/* 整張卡片是購買按鈕；「查看條件」疊在上面，兩顆按鈕不互相包住 */}
      <button
        type="button"
        aria-label={`${text.buy} ${item.name}`}
        onClick={() => onBuy(item)}
        className="focus-ring absolute inset-0 cursor-pointer rounded-card"
      />
      <span className="pointer-events-none flex flex-col items-center gap-1">
        <ItemThumb item={item} isFaded />
        <span className={nameRow}>{item.name}</span>
        <span className={`${infoRow} text-small`}>
          {item.price !== null && <CoinAmount amount={item.price} />}
        </span>
      </span>
      <LockIcon className="pointer-events-none absolute top-2 right-2 size-4" />
      {item.unlockRule ? (
        <button
          type="button"
          aria-label={`${text.viewCondition} ${item.name}`}
          onClick={() => setConditionOpen(true)}
          className="focus-ring press-bounce relative h-7 shrink-0 cursor-pointer rounded-full border-2 border-primary bg-lime px-3 text-caption font-bold whitespace-nowrap night:text-ink"
        >
          {text.viewCondition}
        </button>
      ) : (
        actionRow
      )}
      {isConditionOpen && (
        <UnlockDetailModal
          name={item.name}
          picture={<ItemThumb item={item} isLarge />}
          unlockRule={item.unlockRule}
          progress={item.progress}
          price={item.price}
          onClose={() => setConditionOpen(false)}
        />
      )}
    </div>
  );
}

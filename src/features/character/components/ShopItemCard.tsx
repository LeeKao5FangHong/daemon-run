import { CheckIcon } from '@/components/icons/CheckIcon';
import { EggIcon } from '@/components/icons/EggIcon';
import { LockIcon } from '@/components/icons/LockIcon';
import { cssColor } from '@/components/mascotLook';
import { PopcornChicken } from '@/components/PopcornChicken';
import { zhTW } from '@/locales/zh-TW';

import type { AccessoryEntry, ColorEntry } from '../types';
import { unlockConditionText, unlockProgressText } from '../unlockText';
import { AccessoryThumb } from './AccessoryThumb';

const text = zhTW.shop.card;

type ShopItemCardProps = {
  // 顏色只能解鎖不能購買，和配件共用同一種卡片
  item: AccessoryEntry | ColorEntry;
  onBuy: (item: AccessoryEntry) => void;
};

// 單品圖；顏色畫成色票
function ItemThumb({ item, className }: { item: ShopItemCardProps['item']; className?: string }) {
  if ('hex' in item) {
    return (
      <span className="flex h-16 items-center justify-center">
        <span
          aria-hidden="true"
          style={{ background: cssColor(item.hex) }}
          className={`size-12 rounded-full border-2 border-primary ${className ?? ''}`}
        />
      </span>
    );
  }
  return <AccessoryThumb accessoryId={item.id} className={`h-16 w-auto ${className ?? ''}`} />;
}

const frame =
  'flex w-full flex-col items-center gap-2 rounded-card border-2 bg-surface p-3 shadow-card';

// 單一商品（FR-SHOP-03）：可購買、已擁有、未解鎖三種狀態。狀態都有文字，不只靠顏色（NFR-COM-06）
export function ShopItemCard({ item, onBuy }: ShopItemCardProps) {
  if (item.isOwned) {
    // 已擁有：整張卡片停用，蓋上一層灰色遮罩，「已擁有」標籤在最上層
    return (
      <div aria-disabled="true" className={`${frame} relative cursor-not-allowed border-line`}>
        <ItemThumb item={item} />
        <p className="text-small font-bold">{item.name}</p>
        <span aria-hidden="true" className="invisible text-small">
          &nbsp;
        </span>
        <span className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-card bg-disabled/75">
          <span className="flex items-center gap-1 rounded-full border-2 border-primary bg-surface px-3 py-1 text-small font-bold">
            <CheckIcon className="size-4" />
            {text.owned}
          </span>
        </span>
      </div>
    );
  }

  // 預設顏色一定是已擁有，走不到下面的購買
  if (item.acquire === 'unlock' || 'hex' in item) {
    const progress = unlockProgressText(item.progress);
    return (
      <div className={`${frame} border-line`}>
        <div className="relative flex h-16 items-center justify-center">
          <ItemThumb item={item} className="opacity-40" />
          <LockIcon className="absolute size-7" />
        </div>
        <p className="text-small font-bold">{item.name}</p>
        <p className="flex items-center gap-1 text-caption text-muted">
          <span className="sr-only">{text.locked}</span>
          {unlockConditionText(item.unlockRule)}
        </p>
        {progress && <p className="text-caption font-bold tabular-nums">{progress}</p>}
      </div>
    );
  }

  return (
    <button
      type="button"
      aria-label={`${text.buy} ${item.name}`}
      onClick={() => onBuy(item)}
      className={`${frame} focus-ring press-bounce cursor-pointer border-primary hover:shadow-hover`}
    >
      <ItemThumb item={item} />
      <span className="text-small font-bold">{item.name}</span>
      <span className="flex items-center gap-1 text-small font-bold tabular-nums">
        {item.priceCurrency === 'gem' ? (
          <PopcornChicken className="h-6" />
        ) : (
          <EggIcon className="size-5" />
        )}
        {item.price?.toLocaleString('en-US')}
        <span className="sr-only">
          {item.priceCurrency === 'gem' ? zhTW.shop.currency.gem : zhTW.shop.currency.coin}
        </span>
      </span>
    </button>
  );
}

import { CheckIcon } from '@/components/icons/CheckIcon';
import { LockIcon } from '@/components/icons/LockIcon';
import { cssColor } from '@/components/mascotLook';
import { zhTW } from '@/locales/zh-TW';

import type { AccessoryEntry, ColorEntry } from '../types';
import { unlockConditionText } from '../unlockText';
import { AccessoryThumb } from './AccessoryThumb';
import { CoinAmount } from './CoinAmount';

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
}: {
  item: ShopItemCardProps['item'];
  isFaded?: boolean;
}) {
  if ('hex' in item) {
    return (
      <span className="relative flex h-16 items-center justify-center">
        {/* 半透明色票墊白底、框線維持深藍：深色模式的色調才跟淺色一樣，不會變灰 */}
        {isFaded && <span aria-hidden="true" className="absolute size-12 rounded-full bg-white" />}
        <span
          aria-hidden="true"
          style={{ background: cssColor(item.hex) }}
          className={`relative size-12 rounded-full border-2 border-primary ${isFaded ? 'opacity-50 night:border-ink' : ''}`}
        />
      </span>
    );
  }
  return (
    <AccessoryThumb
      accessoryId={item.id}
      className={`h-16 w-auto ${isFaded ? 'opacity-50' : ''}`}
    />
  );
}

// 每張卡片都是同樣四格、固定高度：圖、名稱、價格或狀態、條件（沒有條件也留位置），各卡片才會對齊
const nameRow = 'h-5 w-full truncate text-center text-small font-bold';
const infoRow = 'flex h-6 items-center justify-center gap-1';
const actionRow = <span aria-hidden="true" className="h-8 shrink-0" />;

const frame =
  'relative flex w-full flex-col items-center gap-1 rounded-card border-2 bg-surface p-3 shadow-card';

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

  return (
    <button
      type="button"
      aria-label={`${text.buy} ${item.name}`}
      onClick={() => onBuy(item)}
      className={`${frame} focus-ring press-bounce cursor-pointer border-primary hover:shadow-hover`}
    >
      <ItemThumb item={item} isFaded />
      <LockIcon className="absolute top-2 right-2 size-4" />
      <span className={nameRow}>{item.name}</span>
      <span className={`${infoRow} text-small`}>
        {item.price !== null && <CoinAmount amount={item.price} />}
      </span>
      {/* 目標款：免費獲得的條件（進度在購買視窗）；基本款留空 */}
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

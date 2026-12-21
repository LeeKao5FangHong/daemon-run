import { Link } from 'react-router';

import { zhTW } from '@/locales/zh-TW';

import type { AccessoryEntry, ColorEntry } from '../types';
import { unlockConditionText } from '../unlockText';
import { CoinAmount } from './CoinAmount';

const text = zhTW.character;

type LockedDetailProps = {
  name: string;
  item: AccessoryEntry | ColorEntry;
  // 特殊顏色在衣櫃直接購買；沒有傳入時（配件）顯示「前往商店」
  onBuy?: () => void;
};

const actionClass =
  'focus-ring press-bounce flex h-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-primary bg-lime px-4 text-small font-bold night:text-ink';

// 點到還沒擁有的顏色或配件時顯示取得方式（FR-CHAR-08、FR-COIN-10）：
// 價格，目標款再加免費獲得的條件；配件前往商店，特殊顏色在這裡購買
export function LockedDetail({ name, item, onBuy }: LockedDetailProps) {
  return (
    <output className="flex h-10 w-full items-center justify-between gap-3 rounded-card border-2 border-primary bg-sky px-3 text-ink">
      {/* 物品名稱｜價格・條件 */}
      <div className="flex min-w-0 items-center gap-3">
        <p className="shrink-0 text-body font-bold">{name}</p>
        <span aria-hidden="true" className="h-6 w-0.5 shrink-0 rounded-full bg-ink/30" />
        <p className="line-clamp-2 text-small leading-tight text-ink/70">
          {/* 價格放前面：360 px 寬放不下時截掉的是條件，條件在購買確認視窗看得到 */}
          {item.price !== null && (
            <CoinAmount
              amount={item.price}
              iconClassName="size-4"
              className="align-middle whitespace-nowrap"
            />
          )}
          {item.unlockRule && (
            <>
              <span aria-hidden="true"> ・ </span>
              {text.unlock.condition(unlockConditionText(item.unlockRule))}
            </>
          )}
        </p>
      </div>
      {onBuy ? (
        <button
          type="button"
          aria-label={text.wardrobe.buyColor(name)}
          onClick={onBuy}
          className={actionClass}
        >
          {text.wardrobe.buy}
        </button>
      ) : (
        <Link to="/shop" className={actionClass}>
          {text.wardrobe.goShop}
        </Link>
      )}
    </output>
  );
}

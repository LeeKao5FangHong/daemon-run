import { Link } from 'react-router';

import { zhTW } from '@/locales/zh-TW';

import { shopLinkState } from '../shopLink';
import type { AccessoryEntry, ColorEntry } from '../types';
import { unlockConditionText } from '../unlockText';
import { CoinAmount } from './CoinAmount';

const text = zhTW.character;

type LockedDetailProps = {
  name: string;
  item: AccessoryEntry | ColorEntry;
};

const actionClass =
  'focus-ring press-bounce flex h-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-primary bg-lime px-4 text-small font-bold night:text-ink';

// 點到還沒擁有的顏色或配件時顯示取得方式（FR-CHAR-08、FR-COIN-10）：
// 價格，目標款再加免費獲得的條件。按鈕前往商店並直接打開這件商品的購買視窗
export function LockedDetail({ name, item }: LockedDetailProps) {
  const isColor = 'hex' in item;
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
      <Link
        to="/shop"
        state={shopLinkState(isColor ? 'color' : 'accessory', item.id)}
        aria-label={isColor ? text.wardrobe.buyColor(name) : undefined}
        className={actionClass}
      >
        {isColor ? text.wardrobe.buy : text.wardrobe.goShop}
      </Link>
    </output>
  );
}

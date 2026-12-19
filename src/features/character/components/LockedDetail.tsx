import { Link } from 'react-router';

import { zhTW } from '@/locales/zh-TW';

import { unlockConditionText, unlockProgressText } from '../unlockText';
import type { AccessoryEntry, ColorEntry } from '../types';

const text = zhTW.character;

type LockedDetailProps = {
  name: string;
  item:
    | Pick<AccessoryEntry, 'acquire' | 'price' | 'priceCurrency' | 'unlockRule' | 'progress'>
    | ColorEntry;
};

// 點到還沒擁有的顏色或配件時顯示取得方式（FR-CHAR-08）：購買型是價格與「前往商店」，解鎖型是條件與進度
export function LockedDetail({ name, item }: LockedDetailProps) {
  const isPurchase = 'acquire' in item && item.acquire === 'purchase' && 'price' in item;
  const progress = unlockProgressText(item.progress);

  return (
    <output className="flex h-10 w-full items-center justify-between gap-3 rounded-card border-2 border-primary bg-sky px-3 text-ink">
      {/* 物品名稱｜取得條件（或價格） */}
      <div className="flex min-w-0 items-center gap-3">
        <p className="shrink-0 text-body font-bold">{name}</p>
        <span aria-hidden="true" className="h-6 w-0.5 shrink-0 rounded-full bg-ink/30" />
        {isPurchase && 'price' in item && item.price !== null && item.priceCurrency !== null ? (
          <p className="line-clamp-2 text-small leading-tight text-ink/70">
            {text.price(item.price, item.priceCurrency)}
          </p>
        ) : (
          <p className="line-clamp-2 text-small leading-tight text-ink/70">
            {text.unlock.condition(unlockConditionText(item.unlockRule))}
            {progress && <span className="ml-2 font-bold tabular-nums">{progress}</span>}
          </p>
        )}
      </div>
      {isPurchase && (
        <Link
          to="/shop"
          className="focus-ring press-bounce flex h-9 shrink-0 items-center rounded-full border-2 border-primary bg-lime px-4 text-small font-bold night:text-ink"
        >
          {text.wardrobe.goShop}
        </Link>
      )}
    </output>
  );
}

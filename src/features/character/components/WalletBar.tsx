import { FriedEgg } from '@/components/FriedEgg';
import { PopcornChicken } from '@/components/PopcornChicken';
import { zhTW } from '@/locales/zh-TW';

import type { Wallet } from '../types';

const text = zhTW.shop;

type WalletBarProps = {
  wallet: Wallet;
  // 儲值幣旁的「+」：直接進入購買儲值幣。儲值上線前不傳，不顯示（FR-COIN-18）
  onAddGems?: () => void;
  // 荷包蛋旁的「+」：用鹹酥雞換荷包蛋。兌換上線前不傳，不顯示
  onAddCoins?: () => void;
};

const addButton =
  'focus-ring press-bounce ml-1 flex size-8 cursor-pointer items-center justify-center rounded-full bg-lime text-title leading-none night:text-ink';

// 商店頂端的遊戲幣與儲值幣餘額（FR-SHOP-01）
export function WalletBar({ wallet, onAddGems, onAddCoins }: WalletBarProps) {
  return (
    <fieldset
      className="m-0 flex min-w-0 flex-wrap items-center gap-3 border-0 p-0"
      aria-label={zhTW.shop.balanceLabel}
    >
      <div
        className={`flex h-11 items-center gap-1 rounded-full border-2 border-primary bg-surface py-1 pl-4 text-button ${onAddCoins ? 'pr-1' : 'pr-4'}`}
      >
        <FriedEgg className="size-6" />
        <span className="sr-only">{text.currency.coin}</span>
        <span className="tabular-nums">{wallet.coinBalance.toLocaleString('en-US')}</span>
        {onAddCoins && (
          <button
            type="button"
            aria-label={text.addCoins}
            onClick={onAddCoins}
            className={addButton}
          >
            +
          </button>
        )}
      </div>
      <div
        className={`flex h-11 items-center gap-1 rounded-full border-2 border-primary bg-surface py-1 pl-4 text-button ${onAddGems ? 'pr-1' : 'pr-4'}`}
      >
        <PopcornChicken className="h-7" />
        <span className="sr-only">{text.currency.gem}</span>
        <span className="tabular-nums">{wallet.gemBalance.toLocaleString('en-US')}</span>
        {onAddGems && (
          <button type="button" aria-label={text.addGems} onClick={onAddGems} className={addButton}>
            +
          </button>
        )}
      </div>
    </fieldset>
  );
}

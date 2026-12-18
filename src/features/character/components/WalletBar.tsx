import { CoinIcon } from '@/components/icons/CoinIcon';
import { DiamondIcon } from '@/components/icons/DiamondIcon';
import { zhTW } from '@/locales/zh-TW';

import type { Wallet } from '../types';

const text = zhTW.shop;

type WalletBarProps = {
  wallet: Wallet;
  // 儲值幣旁的「+」：直接進入購買儲值幣
  onAddGems: () => void;
};

// 商店頂端的遊戲幣與儲值幣餘額（FR-SHOP-01）
export function WalletBar({ wallet, onAddGems }: WalletBarProps) {
  return (
    <fieldset
      className="m-0 flex min-w-0 flex-wrap items-center gap-3 border-0 p-0"
      aria-label={zhTW.shop.balanceLabel}
    >
      <p className="flex items-center gap-2 rounded-full border-2 border-primary bg-surface px-4 py-1.5 text-button">
        <CoinIcon className="size-6 text-yellow" />
        <span className="sr-only">{text.currency.coin}</span>
        <span className="tabular-nums">{wallet.coinBalance.toLocaleString('en-US')}</span>
      </p>
      <div className="flex items-center gap-1 rounded-full border-2 border-primary bg-surface py-1 pr-1 pl-4 text-button">
        <DiamondIcon className="size-6 text-sky" />
        <span className="sr-only">{text.currency.gem}</span>
        <span className="tabular-nums">{wallet.gemBalance.toLocaleString('en-US')}</span>
        <button
          type="button"
          aria-label={text.addGems}
          onClick={onAddGems}
          className="focus-ring press-bounce ml-1 flex size-8 cursor-pointer items-center justify-center rounded-full bg-lime text-title leading-none night:text-ink"
        >
          +
        </button>
      </div>
    </fieldset>
  );
}

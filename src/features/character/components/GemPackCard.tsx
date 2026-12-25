import { Button } from '@/components/Button';
import { PopcornChicken } from '@/components/PopcornChicken';
import { zhTW } from '@/locales/zh-TW';

import type { GemPack } from '../types';

const text = zhTW.shop.gem;

// 個數越多圖越豐盛
const PICTURES = { 30: 'single', 50: 'pile', 100: 'box', 150: 'box', 300: 'double' } as const;

type GemPackCardProps = {
  gems: GemPack;
  amountTwd: number;
  isPending: boolean;
  onBuy: (gems: GemPack) => void;
};

// 單一鹹酥雞方案（FR-SHOP-07）：個數、價格與「購買」
export function GemPackCard({ gems, amountTwd, isPending, onBuy }: GemPackCardProps) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-card border-2 border-primary bg-surface p-4 shadow-card">
      <PopcornChicken variant={PICTURES[gems]} className="h-16" />
      <p className="text-center text-button font-bold whitespace-nowrap">{text.pack(gems)}</p>
      <p className="text-body tabular-nums">{text.priceTwd(amountTwd)}</p>
      <Button
        size="pill"
        aria-label={`${text.buy} ${text.pack(gems)}`}
        disabled={isPending}
        onClick={() => onBuy(gems)}
      >
        {isPending ? text.buying : text.buy}
      </Button>
    </div>
  );
}

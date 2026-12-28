import { Button } from '@/components/Button';
import { PopcornChicken, type PopcornChickenVariant } from '@/components/PopcornChicken';
import { zhTW } from '@/locales/zh-TW';

const text = zhTW.shop.gem;

type GemPackCardProps = {
  gems: number;
  // 顯示的價格，例如「NT$ 30」；App 內購買由 App 商店提供
  priceLabel: string;
  // 個數越多圖越豐盛
  picture: PopcornChickenVariant;
  isPending: boolean;
  onBuy: () => void;
};

// 單一儲值幣方案（FR-SHOP-07）：個數、價格與「購買」。網頁版與 App 內購買共用
export function GemPackCard({ gems, priceLabel, picture, isPending, onBuy }: GemPackCardProps) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-card border-2 border-primary bg-surface p-4 shadow-card">
      <PopcornChicken variant={picture} className="h-16" />
      <p className="text-center text-button font-bold whitespace-nowrap">{text.pack(gems)}</p>
      <p className="text-body tabular-nums">{priceLabel}</p>
      <Button
        size="pill"
        aria-label={`${text.buy} ${text.pack(gems)}`}
        disabled={isPending}
        onClick={onBuy}
      >
        {isPending ? text.buying : text.buy}
      </Button>
    </div>
  );
}

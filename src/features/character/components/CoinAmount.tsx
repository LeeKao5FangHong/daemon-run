import { FriedEgg } from '@/components/FriedEgg';
import { zhTW } from '@/locales/zh-TW';

type CoinAmountProps = {
  amount: number;
  // 圖示大小，預設跟商店卡片一樣
  iconClassName?: string;
  className?: string;
};

// 荷包蛋數量：圖示加數字，跟商店卡片一樣。單位文字只給輔助科技（NFR-COM-06）
export function CoinAmount({ amount, iconClassName = 'size-5', className = '' }: CoinAmountProps) {
  return (
    <span className={`inline-flex items-center gap-1 font-bold tabular-nums ${className}`}>
      <FriedEgg className={iconClassName} />
      {amount.toLocaleString('en-US')}
      <span className="sr-only"> {zhTW.shop.currency.coin}</span>
    </span>
  );
}

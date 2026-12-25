import { FriedEgg } from '@/components/FriedEgg';
import { zhTW } from '@/locales/zh-TW';
import type { CoinReward } from '@/types/api/character';

const copy = zhTW.workout.coins;

// 這筆紀錄獲得的荷包蛋與原因（FR-COIN-07）。超過 7 天的紀錄說明不會獲得；其他沒有獲得的情況不顯示
export function CoinRewardSummary({ coins, className }: { coins: CoinReward; className: string }) {
  const total = coins.items.reduce((sum, item) => sum + item.amount, 0);
  if (!coins.isTooOld && total === 0) return null;

  return (
    <section className={className}>
      <h2 className="flex items-center gap-2 text-button">
        <FriedEgg className="size-6" />
        {coins.isTooOld ? copy.title : copy.earned(total)}
      </h2>
      {coins.isTooOld ? (
        <p className="mt-2 text-body">{copy.tooOld}</p>
      ) : (
        <ul className="mt-2 flex flex-col gap-1">
          {coins.items.map((item) => (
            <li key={item.type} className="flex justify-between text-body tabular-nums">
              <span>{copy.reasons[item.type]}</span>
              <span className="font-bold">+{item.amount}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// 沒有結算頁的建立（從紀錄列表手動新增、匯入）：接在「建立成功」後面的一句話
export function coinRewardToast(coins: CoinReward): string | null {
  const total = coins.items.reduce((sum, item) => sum + item.amount, 0);
  if (coins.isTooOld) return copy.tooOld;
  return total > 0 ? copy.earned(total) : null;
}

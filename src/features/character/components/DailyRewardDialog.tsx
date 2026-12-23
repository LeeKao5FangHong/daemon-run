import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { FriedEgg } from '@/components/FriedEgg';
import { ConfettiRain } from '@/features/badge';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { shopApi } from '../api';
import { characterKeys } from '../queryKeys';
import { DAILY_REWARD_COINS } from '../types';

const text = zhTW.shop.dailyReward;

type DailyRewardDialogProps = {
  day: string;
  isAchieved: boolean;
  // 判斷用的資料（例如個人資料）都載好了
  isReady: boolean;
  // 獎勵流程處理完：沒有獎勵、或視窗按掉之後。首頁用它決定何時接後面的導覽
  onSettled?: () => void;
};

// 達成每日運動目標的獎勵：當天第一次達標時領取（同一天只發一次由 API 把關），並跳出提示窗。
// 接後端時不會發（目標獎勵在新增紀錄時發放，見 api.http.ts），視窗只在範例資料出現
export function DailyRewardDialog({ day, isAchieved, isReady, onSettled }: DailyRewardDialogProps) {
  const queryClient = useQueryClient();
  const [isOpen, setOpen] = useState(false);
  const onSettledRef = useRef(onSettled);
  useEffect(() => {
    onSettledRef.current = onSettled;
  });

  useEffect(() => {
    if (!isReady) return;
    if (!isAchieved) {
      onSettledRef.current?.();
      return;
    }
    void shopApi.claimDailyReward(day).then(({ wallet, isGranted }) => {
      if (!isGranted) {
        onSettledRef.current?.();
        return;
      }
      queryClient.setQueryData(characterKeys.wallet, wallet);
      // 發放紀錄跟著變了：首頁卡片的「已領取」看它（useDailyGoalRewarded）
      void queryClient.invalidateQueries({ queryKey: characterKeys.coinGrants(day) });
      setOpen(true);
    });
  }, [day, isAchieved, isReady, queryClient]);

  const close = () => {
    setOpen(false);
    onSettledRef.current?.();
  };
  // 按「開心收下」：關掉視窗並跳小提示
  const accept = () => {
    close();
    showToast(text.received(DAILY_REWARD_COINS));
  };

  return (
    <Dialog
      isOpen={isOpen}
      title={text.title}
      description={
        <>
          {/* 提示窗在最上層，彩帶放在窗裡才看得到；進來飄一次，減少動態效果時不顯示 */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-10 motion-reduce:hidden"
          >
            <ConfettiRain isOnce />
          </div>
          <p className="flex items-center justify-center gap-1">
            {text.bodyBefore}
            <FriedEgg className="size-6" />
            {text.bodyAfter(DAILY_REWARD_COINS)}
          </p>
        </>
      }
      tone="success"
      onClose={close}
    >
      <Button size="dialog" variant="primary" onClick={accept}>
        {text.confirm}
      </Button>
    </Dialog>
  );
}

import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { shopApi } from '../api';
import { characterKeys } from '../queryKeys';
import { WEEKLY_REWARD_COINS } from '../types';

// 本週達標時領獎勵；同一週只發一次由 API 把關，之後改目標也不會再發。
// 規格沒有每週獎勵（#158 的暫定示範），接後端時不發放（api.http.ts），首頁也不標示「已領取」
export function useWeeklyReward(weekStart: string, isAchieved: boolean) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!isAchieved) return;
    void shopApi.claimWeeklyReward(weekStart).then(({ wallet, isGranted }) => {
      if (!isGranted) return;
      queryClient.setQueryData(characterKeys.wallet, wallet);
      showToast(zhTW.shop.weeklyReward(WEEKLY_REWARD_COINS));
    });
  }, [weekStart, isAchieved, queryClient]);
}

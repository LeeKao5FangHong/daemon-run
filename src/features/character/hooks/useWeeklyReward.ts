import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { shopApi } from '../api';
import { characterKeys } from '../queryKeys';
import { WEEKLY_REWARD_COINS } from '../types';

// 本週達標時領獎勵；同一週只發一次由 API 把關，之後改目標也不會再發。
// 回傳本週的獎勵是否已領取（剛領到，或之前就領過）
export function useWeeklyReward(weekStart: string, isAchieved: boolean) {
  const queryClient = useQueryClient();
  const [claimedWeek, setClaimedWeek] = useState<string>();
  useEffect(() => {
    if (!isAchieved) return;
    void shopApi.claimWeeklyReward(weekStart).then(({ wallet, isGranted }) => {
      setClaimedWeek(weekStart);
      if (!isGranted) return;
      queryClient.setQueryData(characterKeys.wallet, wallet);
      showToast(zhTW.shop.weeklyReward(WEEKLY_REWARD_COINS));
    });
  }, [weekStart, isAchieved, queryClient]);
  return isAchieved && claimedWeek === weekStart;
}

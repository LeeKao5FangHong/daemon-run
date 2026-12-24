import { useQuery } from '@tanstack/react-query';

import { shopApi } from '../api';
import { characterKeys } from '../queryKeys';

// 這一天的目標獎勵（FR-COIN-02）是否已經發放，以後端的發放紀錄為準。
// 目標獎勵在新增紀錄時發放，門檻是當天合計 10 分鐘加上每日目標，比首頁的「已達成」高（FR-COIN-06），
// 所以不能拿首頁的達成判斷代替。isEnabled 為 false（例如還沒達成每日目標）時不查詢，回傳 false
export function useDailyGoalRewarded(day: string, isEnabled: boolean) {
  const { data: isRewarded = false } = useQuery({
    queryKey: characterKeys.coinGrants(day),
    queryFn: () => shopApi.getCoinGrants(day),
    enabled: isEnabled,
    select: (grants) => grants.some((grant) => grant.type === 'daily_goal'),
  });
  return isEnabled && isRewarded;
}

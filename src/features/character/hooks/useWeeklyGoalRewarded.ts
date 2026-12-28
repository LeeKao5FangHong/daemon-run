import { useQuery } from '@tanstack/react-query';

import { shopApi } from '../api';
import { characterKeys } from '../queryKeys';

// 這一週的每週目標獎勵（FR-COIN-28）是否已經發放，以後端的發放紀錄為準；發放紀錄列在那一週的週一。
// 每週目標獎勵在新增紀錄時發放，只算新增時在 7 天內的紀錄，上線前的紀錄也不補發（FR-COIN-22、29），
// 所以首頁的「已完成」不等於已經發放。isEnabled 為 false（例如本週還沒達成）時不查詢，回傳 false
export function useWeeklyGoalRewarded(weekStart: string, isEnabled: boolean) {
  const { data: isRewarded = false } = useQuery({
    queryKey: characterKeys.coinGrants(weekStart),
    queryFn: () => shopApi.getCoinGrants(weekStart),
    enabled: isEnabled,
    select: (grants) => grants.some((grant) => grant.type === 'weekly_goal'),
  });
  return isEnabled && isRewarded;
}

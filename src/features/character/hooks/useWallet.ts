import { useQuery } from '@tanstack/react-query';

import { shopApi } from '../api';
import { characterKeys } from '../queryKeys';

// 遊戲幣與儲值幣餘額；餘額以後端為準，前端不自己加減
export function useWallet() {
  return useQuery({
    queryKey: characterKeys.wallet,
    queryFn: () => shopApi.getWallet(),
  });
}

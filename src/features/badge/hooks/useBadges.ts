import { useQuery } from '@tanstack/react-query';

import { badgeApi } from '../api';
import { badgeKeys } from '../queryKeys';
import type { GetBadgesParams } from '../types';

export function useBadges(params: GetBadgesParams) {
  return useQuery({
    queryKey: badgeKeys.list(params),
    queryFn: () => badgeApi.getBadges(params),
    // 搜尋時保留上一份結果，輸入過程畫面不閃成載入中
    placeholderData: (previous) => previous,
  });
}

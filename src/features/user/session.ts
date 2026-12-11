import type { QueryClient } from '@tanstack/react-query';

import { authKeys } from './queryKeys';

// 登出、刪除帳號、登入失效共用：設為未登入，並清掉其他所有快取，
// 之後按上一頁也看不到紀錄（AC-AUTH-10）
export function clearSignedInData(queryClient: QueryClient) {
  queryClient.setQueryData(authKeys.session(), null);
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== authKeys.all[0] });
}

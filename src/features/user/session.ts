import type { QueryClient } from '@tanstack/react-query';

import { ApiError } from '@/lib/apiError';

import { authKeys } from './queryKeys';

// 登出、刪除帳號、登入失效共用：設為未登入，並清掉其他所有快取，
// 之後按上一頁也看不到紀錄（AC-AUTH-10）
export function clearSignedInData(queryClient: QueryClient) {
  queryClient.setQueryData(authKeys.session(), null);
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== authKeys.all[0] });
}

// 任何 API 回「未登入」（例如其他裝置改了密碼）就當作已登出，AuthGuard 會導回登入頁
// （39-account-management design.md「未登入時全域清除登入狀態」，AC-ACC-02、NFR-ACC-02）
export function clearSessionIfUnauthorized(queryClient: QueryClient, error: unknown) {
  if (error instanceof ApiError && error.code === 'unauthorized') {
    clearSignedInData(queryClient);
  }
}

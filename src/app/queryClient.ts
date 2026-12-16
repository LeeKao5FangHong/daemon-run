import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

import { clearSessionIfUnauthorized } from '@/features/user';

export function createQueryClient() {
  const queryClient: QueryClient = new QueryClient({
    // 網路不穩時只重試一次，讓錯誤畫面早點出現（預設重試 3 次要等約 7 秒）
    defaultOptions: { queries: { retry: 1 } },
    queryCache: new QueryCache({
      onError: (error) => clearSessionIfUnauthorized(queryClient, error),
    }),
    mutationCache: new MutationCache({
      onError: (error) => clearSessionIfUnauthorized(queryClient, error),
    }),
  });
  return queryClient;
}

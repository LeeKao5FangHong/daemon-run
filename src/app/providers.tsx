import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

type ProvidersProps = {
  children: ReactNode;
};

// AuthProvider 等第一個登入功能再加入（見 react-patterns.md「狀態」）
export function Providers({ children }: ProvidersProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        // 網路不穩時只重試一次，讓錯誤畫面早點出現（預設重試 3 次要等約 7 秒）
        defaultOptions: { queries: { retry: 1 } },
      }),
  );

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

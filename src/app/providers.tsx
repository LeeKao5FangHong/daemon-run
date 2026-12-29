import { QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

import { CharacterLookProvider } from '@/features/character';
import { NudgeToastHost } from '@/features/friend';
import { AuthProvider } from '@/features/user';

import { createQueryClient } from './queryClient';

type ProvidersProps = {
  children: ReactNode;
};

// 登入狀態存在 Query 快取，AuthProvider 要放在 QueryClientProvider 裡面（react-patterns.md「狀態」）
export function Providers({ children }: ProvidersProps) {
  const [queryClient] = useState(createQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <CharacterLookProvider>
          {children}
          <NudgeToastHost />
        </CharacterLookProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

import { QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

import { CharacterLookProvider } from '@/features/character';
import { MyStatusSection, NudgeToastHost } from '@/features/friend';
import { AuthProvider, SettingsExtraContext } from '@/features/user';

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
          {/* 設定頁與設定視窗的「我的個人狀態」由好友系統提供 */}
          <SettingsExtraContext value={<MyStatusSection />}>{children}</SettingsExtraContext>
          <NudgeToastHost />
        </CharacterLookProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

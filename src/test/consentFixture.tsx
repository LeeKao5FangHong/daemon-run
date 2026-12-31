// 需要登入狀態與條款的測試共用：以指定的待同意條款包住畫面
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { vi } from 'vitest';

import { AuthProvider } from '@/features/user/components/auth/AuthProvider';
import { authKeys } from '@/features/user/queryKeys';
import { authService, type CurrentUser } from '@/lib/auth';
import type { LegalDocument } from '@/types/legal';

export const SIGNED_IN_USER: CurrentUser = {
  id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
  email: 'ming@example.com',
  emailVerified: true,
  hasProfile: true,
  hasPassword: true,
  googleLinked: false,
};

export function signedInWrapper(
  pendingConsents: LegalDocument[],
  overrides: Partial<CurrentUser> = {},
) {
  const user = { ...SIGNED_IN_USER, ...overrides, pendingConsents };
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(user);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.setQueryData(authKeys.session(), user);
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
  return { Wrapper, queryClient };
}

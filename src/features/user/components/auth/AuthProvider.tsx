import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, type ReactNode } from 'react';

import { AuthContext, type AuthContextValue, type AuthStatus } from '@/features/user/authContext';
import { authKeys } from '@/features/user/queryKeys';
import { authService } from '@/lib/auth';
import type { LoginRequest } from '@/types/api/auth';

type AuthProviderProps = {
  children: ReactNode;
};

// 在 App 最外層保存登入狀態（auth.md 元件表）。啟動時讀取目前使用者，Cookie 有效就直接是已登入（AC-AUTH-07）
export function AuthProvider({ children }: AuthProviderProps) {
  const queryClient = useQueryClient();
  const { data, isPending } = useQuery({
    queryKey: authKeys.session(),
    queryFn: () => authService.getCurrentUser(),
    staleTime: Infinity,
    retry: false,
  });

  const login = useCallback(
    async (input: LoginRequest) => {
      const user = await authService.login(input);
      queryClient.setQueryData(authKeys.session(), user);
      return user;
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    await authService.logout();
    queryClient.setQueryData(authKeys.session(), null);
    // 清掉其他所有快取，登出後按上一頁也看不到紀錄（AC-AUTH-10）
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== authKeys.all[0] });
  }, [queryClient]);

  const user = data ?? null;
  const status: AuthStatus = isPending ? 'loading' : user ? 'signedIn' : 'signedOut';
  const value = useMemo<AuthContextValue>(
    () => ({ user, status, login, logout }),
    [user, status, login, logout],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

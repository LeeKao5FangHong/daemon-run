import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useState, type ReactNode } from 'react';

import { AuthContext, type AuthContextValue, type AuthStatus } from '@/features/user/authContext';
import { authKeys } from '@/features/user/queryKeys';
import { clearSignedInData } from '@/features/user/session';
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

  const [hasLoggedOut, setHasLoggedOut] = useState(false);
  const logout = useCallback(async () => {
    await authService.logout();
    // 先記下是自己登出再清登入狀態，AuthGuard 看到未登入時才知道要回歡迎畫面
    setHasLoggedOut(true);
    clearSignedInData(queryClient);
  }, [queryClient]);

  const user = data ?? null;
  // 有人登入後（登入頁、驗證信）重新計算，之後登入失效才會導到登入頁
  const [previousUser, setPreviousUser] = useState(user);
  if (user !== previousUser) {
    setPreviousUser(user);
    if (user) setHasLoggedOut(false);
  }
  const status: AuthStatus = isPending ? 'loading' : user ? 'signedIn' : 'signedOut';
  const value = useMemo<AuthContextValue>(
    () => ({ user, status, hasLoggedOut, login, logout }),
    [user, status, hasLoggedOut, login, logout],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

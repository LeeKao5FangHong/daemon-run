import { createContext } from 'react';

import type { CurrentUser } from '@/lib/auth';
import type { LoginRequest } from '@/types/api/auth';

export type AuthStatus = 'loading' | 'signedIn' | 'signedOut';

export type AuthContextValue = {
  user: CurrentUser | null;
  status: AuthStatus;
  // 使用者自己按了登出，而且還沒再登入；登入失效與刪除帳號不算（AC-AUTH-10）
  hasLoggedOut: boolean;
  login: (input: LoginRequest) => Promise<CurrentUser>;
  logout: () => Promise<void>;
};

// 值由 AuthProvider 提供；目前使用者存在 Query 快取，這裡只放讀取結果與操作（28-email-auth design.md「登入狀態用 Query 保存」）
export const AuthContext = createContext<AuthContextValue | null>(null);

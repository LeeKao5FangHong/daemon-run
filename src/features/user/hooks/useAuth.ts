import { useContext } from 'react';

import { AuthContext, type AuthContextValue } from '@/features/user/authContext';

// 取得登入狀態與使用者，提供 login、logout（auth.md 元件表）
export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth 必須在 AuthProvider 裡使用');
  return value;
}

import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';

import { LoadingState } from '@/components/LoadingState';
import {
  type JustRegisteredState,
  LOGIN_PATH,
  REGISTER_PROFILE_PATH,
  redirectPathAfterLogin,
  WELCOME_PATH,
} from '@/features/user/authRoutes';
import { useAuth } from '@/features/user/hooks/useAuth';

type AuthGuardProps = {
  // signedIn：要登入且建立角色才能看（一般頁面）；signedOut：登入後不該再看（登入、註冊、忘記密碼頁）；
  // needsProfile：已登入但還沒建立角色才能看（建立角色頁）
  require: 'signedIn' | 'signedOut' | 'needsProfile';
  // 直接包住內容時用（沒給就顯示子路由）
  children?: ReactNode;
};

// 用在路由的 element，通過時顯示子路由（auth.md 元件表）
export function AuthGuard({ require, children }: AuthGuardProps) {
  const { status, user, hasLoggedOut } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <LoadingState />;

  if (require === 'signedOut') {
    if (status === 'signedIn') {
      return <Navigate to={redirectPathAfterLogin(location.state, user ?? undefined)} replace />;
    }
    return children ?? <Outlet />;
  }

  if (status === 'signedOut') {
    // 開啟 App（首頁）先看歡迎畫面；直接開其他網址才去登入頁（FR-AUTH-14）。
    // 自己登出後一律回歡迎畫面，也不記原頁面，換帳號登入才不會回到前一個人的頁面（AC-AUTH-10）
    if (hasLoggedOut || location.pathname === '/') return <Navigate to={WELCOME_PATH} replace />;
    // 記住原本要去的頁面，登入後回到那裡
    return <Navigate to={LOGIN_PATH} replace state={{ from: location }} />;
  }

  const hasProfile = user?.hasProfile ?? false;
  // 驗證完信箱但還沒建立角色就離開，下次進來先完成建立角色（FR-AUTH-13）
  if (require === 'signedIn' && !hasProfile) return <Navigate to={REGISTER_PROFILE_PATH} replace />;
  // 建立角色完成的那一刻，這一頁的「已有角色」判斷會和頁面自己的導頁搶先；兩邊都帶上
  // justRegistered，首頁才一定跳出加到主畫面教學（FR-AUTH-13）
  if (require === 'needsProfile' && hasProfile) {
    const state: JustRegisteredState = { justRegistered: true };
    return <Navigate to="/" replace state={state} />;
  }

  return children ?? <Outlet />;
}

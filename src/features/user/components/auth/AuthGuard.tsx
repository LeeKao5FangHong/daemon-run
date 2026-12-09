import { Navigate, Outlet, useLocation } from 'react-router';

import { LoadingState } from '@/components/LoadingState';
import { LOGIN_PATH, redirectPathAfterLogin } from '@/features/user/authRoutes';
import { useAuth } from '@/features/user/hooks/useAuth';

type AuthGuardProps = {
  // signedIn：要登入才能看（一般頁面）；signedOut：登入後不該再看（登入、註冊、忘記密碼頁）
  require: 'signedIn' | 'signedOut';
};

// 用在路由的 element，通過時顯示子路由（auth.md 元件表）
export function AuthGuard({ require }: AuthGuardProps) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <LoadingState />;

  if (require === 'signedIn' && status === 'signedOut') {
    // 記住原本要去的頁面，登入後回到那裡
    return <Navigate to={LOGIN_PATH} replace state={{ from: location }} />;
  }

  if (require === 'signedOut' && status === 'signedIn') {
    return <Navigate to={redirectPathAfterLogin(location.state)} replace />;
  }

  return <Outlet />;
}

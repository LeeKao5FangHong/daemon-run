import { Outlet, useLocation, useNavigate } from 'react-router';

import { AppShell } from '@/components/AppShell';
import { ToastHost } from '@/components/ToastHost';
import { zhTW } from '@/locales/zh-TW';

const NAV_ITEMS = [
  { to: '/', label: zhTW.nav.home },
  { to: '/history', label: zhTW.nav.history },
  { to: '/components', label: zhTW.nav.components },
];

const TITLES: Record<string, string> = {
  '/': zhTW.nav.home,
  '/history': zhTW.nav.history,
  '/components': zhTW.nav.components,
  '/workout/select': zhTW.home.selectWorkout,
  '/overview': zhTW.home.links.overview,
  '/notifications/settings': zhTW.home.links.notificationSettings,
  '/badges': zhTW.home.links.badges,
  '/mood-calendar': zhTW.home.weekTitle,
  '/notifications': zhTW.nav.notifications,
  '/profile': zhTW.nav.profile,
};

export function AppLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  // 列表、詳情與建立紀錄自己畫頁首（返回在頁面內）
  const hasPageHeader =
    pathname === '/history' || /^\/history\/[^/]+$/.test(pathname) || pathname === '/record/new';

  return (
    <AppShell
      title={TITLES[pathname] ?? zhTW.app.name}
      hasPageHeader={hasPageHeader}
      isBare={pathname === '/'}
      onBack={pathname === '/' ? undefined : () => void navigate('/')}
      navItems={NAV_ITEMS}
      notificationsTo="/notifications"
      profileTo="/profile"
    >
      <Outlet />
      {/* 放在版面上，換頁後提示仍看得到 */}
      <ToastHost />
    </AppShell>
  );
}

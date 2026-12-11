import { Outlet, useLocation, useNavigate } from 'react-router';

import { AppShell } from '@/components/AppShell';
import { ToastHost } from '@/components/ToastHost';
import { useUnreadCount } from '@/features/notify';
import { zhTW } from '@/locales/zh-TW';

const NAV_ITEMS = [
  { to: '/', label: zhTW.nav.home },
  { to: '/history', label: zhTW.nav.history },
  { to: '/trends', label: zhTW.nav.trends },
  { to: '/components', label: zhTW.nav.components },
];

const TITLES: Record<string, string> = {
  '/': zhTW.nav.home,
  '/history': zhTW.nav.history,
  '/trends': zhTW.nav.trends,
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
  const unreadCount = useUnreadCount(pathname);
  // 列表、詳情、建立紀錄與通知的兩頁自己畫頁首（返回在頁面內）
  const hasPageHeader =
    pathname === '/history' ||
    /^\/history\/[^/]+$/.test(pathname) ||
    pathname === '/record/new' ||
    pathname === '/trends' ||
    pathname.startsWith('/notifications');

  return (
    <AppShell
      title={TITLES[pathname] ?? zhTW.app.name}
      hasPageHeader={hasPageHeader}
      isBare={pathname === '/'}
      onBack={pathname === '/' ? undefined : () => void navigate('/')}
      navItems={NAV_ITEMS}
      notificationsTo="/notifications"
      profileTo="/profile"
      unreadCount={unreadCount}
    >
      <Outlet />
      {/* 放在版面上，換頁後提示仍看得到 */}
      <ToastHost />
    </AppShell>
  );
}

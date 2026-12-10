import { Outlet, useLocation, useNavigate } from 'react-router';

import { AppShell } from '@/components/AppShell';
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
  '/notifications': zhTW.nav.notifications,
  '/profile': zhTW.nav.profile,
};

export function AppLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  return (
    <AppShell
      title={TITLES[pathname] ?? zhTW.app.name}
      hasPageHeader={pathname === '/history'}
      onBack={pathname === '/' ? undefined : () => void navigate('/')}
      navItems={NAV_ITEMS}
      notificationsTo="/notifications"
      profileTo="/profile"
    >
      <Outlet />
    </AppShell>
  );
}

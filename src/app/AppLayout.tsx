import { Outlet, useLocation, useNavigate } from 'react-router';

import { AppShell } from '@/components/AppShell';
import { zhTW } from '@/locales/zh-TW';

const NAV_ITEMS = [
  { to: '/', label: zhTW.nav.home },
  { to: '/components', label: zhTW.nav.components },
];

const TITLES: Record<string, string> = {
  '/': zhTW.nav.home,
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
      onBack={pathname === '/' ? undefined : () => void navigate('/')}
      navItems={NAV_ITEMS}
      notificationsTo="/notifications"
      profileTo="/profile"
    >
      <Outlet />
    </AppShell>
  );
}

import { Outlet, useLocation, useNavigate } from 'react-router';

import { AppShell } from '@/components/AppShell';
import { ChartIcon } from '@/components/icons/ChartIcon';
import { HomeIcon } from '@/components/icons/HomeIcon';
import { NotebookIcon } from '@/components/icons/NotebookIcon';
import { TimeIcon } from '@/components/icons/TimeIcon';
import { TrashIcon } from '@/components/icons/TrashIcon';
import { ToastHost } from '@/components/ToastHost';
import { useUnreadCount } from '@/features/notify';
import { zhTW } from '@/locales/zh-TW';

const NAV_ITEMS = [
  { to: '/', label: zhTW.nav.home, icon: <HomeIcon /> },
  { to: '/history', label: zhTW.nav.history, icon: <NotebookIcon /> },
  { to: '/trends', label: zhTW.nav.trends, icon: <ChartIcon /> },
  // 元件展示沒有圖示，在選單中排在其他項目之後
  { to: '/components', label: zhTW.nav.components, menuLast: true },
];

// 只放在紀錄頁的側邊選單最下方，上方導覽列沒有
const EXTRA_MENU_ITEMS = [
  { to: '/history/deleted', label: zhTW.history.recentlyDeleted, icon: <TrashIcon /> },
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
    pathname === '/badges' ||
    pathname.startsWith('/notifications');

  // 運動紀錄列表與最近刪除頁：選單最下方是「最近刪除」；紀錄詳情頁：最下方是「編修紀錄」，開啟面板
  const isRecordPage = pathname === '/history' || pathname === '/history/deleted';
  const isDetailPage = /^\/history\/[^/]+$/.test(pathname) && !isRecordPage;
  const footerItems = isRecordPage
    ? EXTRA_MENU_ITEMS
    : isDetailPage
      ? [{ to: `${pathname}?edits=1`, label: zhTW.detail.editHistory, icon: <TimeIcon /> }]
      : undefined;

  return (
    <AppShell
      title={TITLES[pathname] ?? zhTW.app.name}
      hasPageHeader={hasPageHeader}
      hasMobileActions={isRecordPage || isDetailPage || pathname === '/badges'}
      extraMenuItems={footerItems}
      isBare={pathname === '/'}
      onBack={
        pathname === '/'
          ? undefined
          : () => void navigate(pathname === '/history/deleted' ? '/history' : '/')
      }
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

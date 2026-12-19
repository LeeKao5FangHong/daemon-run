import { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';

import { AppShell } from '@/components/AppShell';
import { BadgeIcon } from '@/components/icons/BadgeIcon';
import { BellIcon } from '@/components/icons/BellIcon';
import { CalendarIcon } from '@/components/icons/CalendarIcon';
import { ChartIcon } from '@/components/icons/ChartIcon';
import { SettingsIcon } from '@/components/icons/SettingsIcon';
import { HomeIcon } from '@/components/icons/HomeIcon';
import { NotebookIcon } from '@/components/icons/NotebookIcon';
import { TimeIcon } from '@/components/icons/TimeIcon';
import { TrashIcon } from '@/components/icons/TrashIcon';
import { ToastHost } from '@/components/ToastHost';
import { useUnreadCount, NotificationPopup } from '@/features/notify';
import { MoodCalendarDialog } from '@/features/history';
import { RecordingRecovery } from '@/features/record';
import {
  AddToHomePrompt,
  LogoutDialog,
  PendingDeletionNotice,
  SettingsDialog,
  useProfile,
} from '@/features/user';
import { NotificationSettingsContext } from '@/components/settingsActions';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { zhTW } from '@/locales/zh-TW';

const NAV_ITEMS = [
  { to: '/', label: zhTW.nav.home, icon: <HomeIcon /> },
  { to: '/history', label: zhTW.nav.history, icon: <NotebookIcon /> },
  { to: '/trends', label: zhTW.nav.trends, icon: <ChartIcon /> },
];

// 元件展示是開發用：只在開發環境出現在導覽列與選單（Penpot 65 沒有這一項），網址不變
const COMPONENTS_ITEM = { to: '/components', label: zhTW.nav.components };
// 元件展示沒有圖示，在選單中排在其他項目之後
const devItems = () => (import.meta.env.DEV ? [{ ...COMPONENTS_ITEM, menuLast: true }] : []);

// 側邊選單（Penpot 65）；上方導覽列仍用 NAV_ITEMS
const DRAWER_ITEMS = [
  { to: '/', label: zhTW.nav.home, icon: <HomeIcon /> },
  { to: '/history', label: zhTW.nav.history, icon: <NotebookIcon /> },
  { to: '/trends', label: zhTW.nav.trends, icon: <ChartIcon /> },
  { to: '/badges', label: zhTW.home.links.badges, icon: <BadgeIcon /> },
  { to: '/mood-calendar', label: zhTW.menu.mood, icon: <CalendarIcon /> },
  { to: '/notifications', label: zhTW.nav.notifications, icon: <BellIcon /> },
  { to: '/profile', label: zhTW.menu.settings, icon: <SettingsIcon /> },
];

// 只放在紀錄頁的側邊選單最下方，上方導覽列沒有
const EXTRA_MENU_ITEMS = [
  { to: '/history/deleted', label: zhTW.history.recentlyDeleted, icon: <TrashIcon /> },
];

// 頁首返回鈕的目的地；沒列出的回首頁
const BACK_TO: Record<string, string> = {
  '/history/deleted': '/history',
  '/notifications/settings': '/notifications',
};

const TITLES: Record<string, string> = {
  '/': zhTW.nav.home,
  '/history': zhTW.nav.history,
  '/trends': zhTW.nav.trends,
  '/components': zhTW.nav.components,
  '/workout/select': zhTW.home.selectWorkout,
  '/workout/gps': zhTW.home.selectWorkout,
  '/notifications/settings': zhTW.home.links.notificationSettings,
  '/badges': zhTW.home.links.badges,
  '/mood-calendar': zhTW.home.weekTitle,
  '/notifications': zhTW.nav.notifications,
  '/profile': zhTW.menu.settings,
};

export function AppLayout() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const unreadCount = useUnreadCount(pathname);
  // 選單頭像旁的名稱（Penpot 65）；等級與進度條已決定先不做
  const { profile } = useProfile();
  // 列表、詳情、建立紀錄、通知的兩頁與選擇運動、計時中自己畫頁首（返回在頁面內）
  const [isCalendarOpen, setCalendarOpen] = useState(false);
  const [isNotifyOpen, setNotifyOpen] = useState(false);
  const [isLogoutOpen, setLogoutOpen] = useState(false);
  // 電腦版的「設定」一律開視窗，手機版進設定頁
  // 'profile'、'notify'：開啟時展開並捲到該區塊（選單的頭像、通知頁的設定鈕）
  const [settings, setSettings] = useState<'all' | 'profile' | 'goal' | 'notify'>();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const openSettings = isDesktop ? () => setSettings('all') : undefined;
  // 「設定」在電腦版是視窗、較窄時是一頁：電腦版開到 /profile（含把視窗拉寬）就回首頁並開視窗
  const isProfileRoute = isDesktop && pathname === '/profile';
  const section = new URLSearchParams(search).get('section');
  const routeSettings =
    section === 'profile' || section === 'goal' || section === 'notify' ? section : 'all';
  if (isProfileRoute && settings !== routeSettings) setSettings(routeSettings);
  useEffect(() => {
    if (isProfileRoute) void navigate('/', { replace: true });
  }, [isProfileRoute, navigate]);
  // 運動心情日曆是視窗，不是一頁：直接進網址時回首頁並開啟
  const isCalendarRoute = pathname === '/mood-calendar';
  if (isCalendarRoute && !isCalendarOpen) setCalendarOpen(true);
  useEffect(() => {
    if (isCalendarRoute) void navigate('/', { replace: true });
  }, [isCalendarRoute, navigate]);
  const isLivePage = pathname.startsWith('/workout/live/');
  const hasPageHeader =
    pathname === '/history' ||
    /^\/history\/[^/]+$/.test(pathname) ||
    pathname === '/record/new' ||
    pathname === '/trends' ||
    pathname === '/profile' ||
    pathname === '/badges' ||
    pathname === '/workout/select' ||
    pathname === '/workout/gps' ||
    isLivePage ||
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
      hasMobileActions={
        isRecordPage ||
        isDetailPage ||
        pathname === '/badges' ||
        pathname === '/profile' ||
        isLivePage
      }
      extraMenuItems={footerItems}
      isBare={pathname === '/'}
      // 通知頁本身不放鈴鐺
      hasNotificationButton={!isLivePage && !pathname.startsWith('/notifications')}
      onBack={pathname === '/' ? undefined : () => void navigate(BACK_TO[pathname] ?? '/')}
      navItems={[...NAV_ITEMS, ...devItems()]}
      drawerItems={[...DRAWER_ITEMS, ...devItems()].map((item) => {
        // 運動心情日曆：在目前的頁面上開視窗
        if (item.to === '/mood-calendar') return { ...item, onSelect: () => setCalendarOpen(true) };
        if (item.to === '/profile') return { ...item, onSelect: openSettings };
        return item;
      })}
      onOpenProfile={openSettings}
      // 選單的吉祥物與名稱：設定裡的個人資料
      menuProfile={{
        name: profile?.nickname,
        to: '/profile?section=profile',
        onSelect: isDesktop ? () => setSettings('profile') : undefined,
      }}
      onLogout={() => setLogoutOpen(true)}
      notificationsTo="/notifications"
      onOpenNotifications={() => setNotifyOpen(true)}
      profileTo="/profile"
      unreadCount={unreadCount}
    >
      {/* 通知頁的設定鈕：電腦版開視窗，手機版進設定頁 */}
      <NotificationSettingsContext
        value={() => {
          if (isDesktop) setSettings('notify');
          else void navigate('/profile?section=notify');
        }}
      >
        <Outlet />
      </NotificationSettingsContext>
      {settings && (
        <SettingsDialog
          openSection={settings === 'all' ? undefined : settings}
          onClose={() => setSettings(undefined)}
        />
      )}
      {isLogoutOpen && <LogoutDialog onClose={() => setLogoutOpen(false)} />}
      {isNotifyOpen && <NotificationPopup onClose={() => setNotifyOpen(false)} />}
      {isCalendarOpen && <MoodCalendarDialog onClose={() => setCalendarOpen(false)} />}
      {/* 放在版面上，換頁後提示仍看得到 */}
      <ToastHost />
      <AddToHomePrompt />
      <PendingDeletionNotice />
      {/* 未上傳的 GPS 紀錄自動重送、紀錄中的恢復（#82） */}
      <RecordingRecovery />
    </AppShell>
  );
}

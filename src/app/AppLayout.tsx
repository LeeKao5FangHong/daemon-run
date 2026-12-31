import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';

import { AppShell } from '@/components/AppShell';
import { RecentlyDeletedHintContext } from '@/components/entryGuideContext';
import { BadgeIcon } from '@/components/icons/BadgeIcon';
import { BellIcon } from '@/components/icons/BellIcon';
import { CalendarIcon } from '@/components/icons/CalendarIcon';
import { CharacterIcon } from '@/components/icons/CharacterIcon';
import { ShopBagIcon } from '@/components/icons/ShopBagIcon';
import { ChartIcon } from '@/components/icons/ChartIcon';
import { SettingsIcon } from '@/components/icons/SettingsIcon';
import { HomeIcon } from '@/components/icons/HomeIcon';
import { NotebookIcon } from '@/components/icons/NotebookIcon';
import { TimeIcon } from '@/components/icons/TimeIcon';
import { TrashIcon } from '@/components/icons/TrashIcon';
import { UserIcon } from '@/components/icons/UserIcon';
import { ToastHost } from '@/components/ToastHost';
import { useUnreadCount, NotificationPopup } from '@/features/notify';
import { MoodCalendarDialog } from '@/features/history';
import { RecordingRecovery } from '@/features/record';
import {
  AddToHomeBanner,
  AddToHomePrompt,
  AuthGuard,
  LogoutDialog,
  PendingDeletionNotice,
  SettingsDialog,
  useAuth,
  useProfile,
} from '@/features/user';
import { NotificationSettingsContext } from '@/components/settingsActions';
import { NotificationVisualsContext } from '@/components/notificationVisuals';
import { BadgeNotificationImage } from '@/features/badge';
import { FriendNotificationAvatar } from '@/features/friend';
import type { FriendLook } from '@/types/api/friends';
import { CharacterDialog } from '@/features/character';
import { FriendDialog } from '@/features/friend';
import { HomePage } from './home/HomePage';
import { TourGuide } from './TourGuide';
import { useBgm } from '@/hooks/useBgm';
import { useGoBack } from '@/hooks/useGoBack';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { dismissEntryGuide, useEntryGuide } from '@/lib/entryGuideStore';
import { isGpsNeverAsked, isGpsOff } from '@/lib/gps';
import { useTour } from '@/lib/tourStore';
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
  { to: '/mood-calendar', label: zhTW.menu.mood, icon: <CalendarIcon /> },
  { to: '/badges', label: zhTW.home.links.badges, icon: <BadgeIcon />, hasDividerAfter: true },
  { to: '/character', label: zhTW.menu.character, icon: <CharacterIcon /> },
  { to: '/friends', label: zhTW.menu.friends, icon: <UserIcon /> },
  { to: '/shop', label: zhTW.menu.shop, icon: <ShopBagIcon />, hasDividerAfter: true },
  { to: '/notifications', label: zhTW.nav.notifications, icon: <BellIcon /> },
  { to: '/profile', label: zhTW.menu.settings, icon: <SettingsIcon /> },
];

// 只放在紀錄頁的側邊選單最下方，上方導覽列沒有
const EXTRA_MENU_ITEMS = [
  {
    to: '/history/deleted',
    label: zhTW.history.recentlyDeleted,
    icon: <TrashIcon />,
    tourId: 'recently-deleted',
  },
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
  '/character': zhTW.menu.character,
  '/character/wardrobe': zhTW.character.wardrobe.title,
  '/shop': zhTW.menu.shop,
  '/friends': zhTW.menu.friends,
  '/friends/add': zhTW.friend.add.title,
  '/friends/blocked': zhTW.friend.blocked.title,
  '/mood-calendar': zhTW.home.weekTitle,
  '/notifications': zhTW.nav.notifications,
  '/profile': zhTW.menu.settings,
};

// 這些頁面自己決定音樂：商店、角色、衣櫃是商店音樂，計時頁是運動音樂
const hasOwnMusic = (pathname: string) => /^\/(shop|character|workout\/live)(\/|$)/.test(pathname);

const notificationVisuals = {
  friendAvatar: (friendId: string | undefined, look: FriendLook, body?: string) => (
    <FriendNotificationAvatar friendId={friendId} look={look} body={body} className="size-10" />
  ),
  badgeImage: (iconUrl: string | undefined, body?: string) => (
    <BadgeNotificationImage iconUrl={iconUrl} body={body} className="size-10 object-contain" />
  ),
};

export function AppLayout() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const backFromSelect = useGoBack(isGpsOff() && isGpsNeverAsked() ? '/' : '/workout/gps');
  const unreadCount = useUnreadCount(pathname);
  // 列表、詳情、建立紀錄、通知的兩頁與選擇運動、計時中自己畫頁首（返回在頁面內）
  const [isCalendarOpen, setCalendarOpen] = useState(false);
  const [isNotifyOpen, setNotifyOpen] = useState(false);
  const [isLogoutOpen, setLogoutOpen] = useState(false);
  // 電腦版的「設定」一律開視窗，手機版進設定頁
  // 'profile'、'notify'：開啟時展開並捲到該區塊（選單的頭像、通知頁的設定鈕）
  const [settings, setSettings] = useState<'all' | 'profile' | 'goal' | 'notify'>();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  // 選單頭像旁的名稱（Penpot 65）；等級與進度條已決定先不做
  const { profile } = useProfile();
  const openSettings = isDesktop ? () => setSettings('all') : undefined;
  const { user, status } = useAuth();
  // 下面兩個網址會換成首頁並開視窗；確認已登入才換，否則 AuthGuard 會當成開啟首頁而不是導到登入頁（FR-AUTH-14）
  const isSignedIn = status === 'signedIn';
  // 「設定」在電腦版是視窗、較窄時是一頁：電腦版開到 /profile（含把視窗拉寬）就回首頁並開視窗
  const isProfileRoute = isSignedIn && isDesktop && pathname === '/profile';
  const section = new URLSearchParams(search).get('section');
  const routeSettings =
    section === 'profile' || section === 'goal' || section === 'notify' ? section : 'all';
  if (isProfileRoute && settings !== routeSettings) setSettings(routeSettings);
  useEffect(() => {
    if (isProfileRoute) void navigate('/', { replace: true });
  }, [isProfileRoute, navigate]);
  // 運動心情日曆是視窗，不是一頁：直接進網址時回首頁並開啟
  const isCalendarRoute = isSignedIn && pathname === '/mood-calendar';
  if (isCalendarRoute && !isCalendarOpen) setCalendarOpen(true);
  useEffect(() => {
    if (isCalendarRoute) void navigate('/', { replace: true });
  }, [isCalendarRoute, navigate]);
  // 我的角色、角色衣櫃、商店：電腦版是蓋在首頁上的視窗（網址照常），較窄時是一頁
  const isCharacterRoute =
    isDesktop &&
    (pathname === '/character' || pathname === '/character/wardrobe' || pathname === '/shop');
  // 好友、加好友、黑名單：電腦版是蓋在首頁上的跳窗（網址照常），較窄時是一頁
  const isFriendRoute = isDesktop && pathname.startsWith('/friends');
  const isOverlayRoute = isCharacterRoute || isFriendRoute;
  const isCharacterPhonePage =
    !isDesktop && (pathname === '/character' || pathname === '/character/wardrobe');
  const isLivePage = pathname.startsWith('/workout/live/');
  const hasPageHeader =
    !isOverlayRoute &&
    (pathname === '/history' ||
      /^\/history\/[^/]+$/.test(pathname) ||
      pathname === '/record/new' ||
      pathname === '/trends' ||
      pathname === '/profile' ||
      pathname === '/badges' ||
      pathname === '/character' ||
      pathname === '/character/wardrobe' ||
      pathname === '/shop' ||
      pathname.startsWith('/friends') ||
      pathname === '/workout/select' ||
      pathname === '/workout/gps' ||
      isLivePage ||
      pathname.startsWith('/notifications'));

  // 運動紀錄列表與最近刪除頁：選單最下方是「最近刪除」；紀錄詳情頁：最下方是「編修紀錄」，開啟面板
  const isRecordPage = pathname === '/history' || pathname === '/history/deleted';
  const isDetailPage = /^\/history\/[^/]+$/.test(pathname) && !isRecordPage;
  const footerItems = isRecordPage
    ? EXTRA_MENU_ITEMS
    : isDetailPage
      ? [
          {
            to: `${pathname}?edits=1`,
            label: zhTW.detail.editHistory,
            icon: <TimeIcon />,
            state: { isFromMenu: true },
            tourId: 'edit-history',
          },
        ]
      : undefined;

  // 入口引導（FR-EDIT-15～18）：最近刪除在列表頁（手機、桌機各一種樣子），編修紀錄只在手機版詳情頁
  const userId = user?.id;
  // 首頁音樂放在共用版面：換到其他頁面時接續，不重新開始（FR-SND-02）
  useBgm(userId && !hasOwnMusic(pathname) ? 'login' : null);
  // 導覽測試播放中不另外跳入口引導
  const isTouring = useTour() !== null;
  const isDeletedGuideOn = useEntryGuide(
    'recentlyDeleted',
    userId,
    !isTouring && pathname === '/history',
  );
  const isEditGuideOn = useEntryGuide('editHistory', userId, !isDesktop && isDetailPage);
  const menuGuide =
    isDeletedGuideOn && !isDesktop
      ? {
          title: zhTW.entryGuide.recentlyDeleted.title,
          description: zhTW.entryGuide.recentlyDeleted.mobile,
          onDismiss: () => dismissEntryGuide('recentlyDeleted'),
        }
      : isEditGuideOn
        ? {
            title: zhTW.entryGuide.editHistory.title,
            description: zhTW.entryGuide.editHistory.mobile,
            onDismiss: () => dismissEntryGuide('editHistory'),
          }
        : undefined;
  const deletedHint =
    isDeletedGuideOn && isDesktop
      ? {
          title: zhTW.entryGuide.recentlyDeleted.title,
          description: zhTW.entryGuide.recentlyDeleted.desktop,
          onDismiss: () => dismissEntryGuide('recentlyDeleted'),
        }
      : null;

  return (
    <>
      <AppShell
        title={TITLES[pathname] ?? zhTW.app.name}
        hasPageHeader={hasPageHeader}
        hasMobileActions={
          isRecordPage ||
          isDetailPage ||
          pathname === '/badges' ||
          pathname === '/profile' ||
          pathname === '/character' ||
          pathname === '/character/wardrobe' ||
          pathname === '/shop' ||
          // 好友列表、加好友、黑名單、我的詳細、好友詳細：手機版右上都有通知與選單鈕
          pathname.startsWith('/friends') ||
          isLivePage
        }
        extraMenuItems={footerItems}
        menuGuide={isTouring ? undefined : menuGuide}
        // 電腦版的角色視窗蓋在首頁上，外層版面要和首頁一樣
        isBare={pathname === '/' || isOverlayRoute}
        // 計時中畫面也有音樂開關
        hasMusicButton={isLivePage}
        // 通知頁本身不放鈴鐺
        hasNotificationButton={
          !isLivePage && !pathname.startsWith('/notifications') && !isCharacterPhonePage
        }
        // 手機版「我的角色」與衣櫃頁：商店鈕換掉通知鈕，和選單鈕排同一行
        headerAction={
          isCharacterPhonePage ? (
            <Link
              to="/shop"
              aria-label={zhTW.shop.title}
              className="focus-ring press-bounce inline-flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-surface text-primary hover:shadow-hover"
            >
              <ShopBagIcon className="size-6" />
            </Link>
          ) : undefined
        }
        onBack={
          pathname === '/' || isOverlayRoute
            ? undefined
            : pathname === '/workout/select'
              ? backFromSelect
              : () => void navigate(BACK_TO[pathname] ?? '/')
        }
        navItems={[...NAV_ITEMS, ...devItems()]}
        drawerItems={[...DRAWER_ITEMS, ...devItems()].map((item) => {
          // 運動心情日曆：在目前的頁面上開視窗
          if (item.to === '/mood-calendar')
            return { ...item, onSelect: () => setCalendarOpen(true) };
          if (item.to === '/profile') return { ...item, onSelect: openSettings };
          return item;
        })}
        onOpenProfile={openSettings}
        // 選單的吉祥物與名稱：設定裡的個人資料
        menuProfile={{
          // 選單的名稱跟著設定裡的暱稱；還沒載入時只顯示吉祥物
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
        <RecentlyDeletedHintContext value={isTouring ? null : deletedHint}>
          <NotificationVisualsContext value={notificationVisuals}>
            <NotificationSettingsContext
              value={() => {
                if (isDesktop) setSettings('notify');
                else void navigate('/profile?section=notify');
              }}
            >
              {pathname === '/' || isOverlayRoute ? (
                // 首頁固定由這裡繪製（開關角色視窗時位置不變），背景動畫才不會因重新掛載而重播
                <>
                  <AuthGuard require="signedIn">
                    <HomePage />
                  </AuthGuard>
                  {isCharacterRoute && (
                    <CharacterDialog onClose={() => void navigate('/')}>
                      <Outlet />
                    </CharacterDialog>
                  )}
                  {isFriendRoute && (
                    <FriendDialog onClose={() => void navigate('/')}>
                      <Outlet />
                    </FriendDialog>
                  )}
                </>
              ) : (
                <Outlet />
              )}
            </NotificationSettingsContext>
          </NotificationVisualsContext>
        </RecentlyDeletedHintContext>
        {settings && (
          <SettingsDialog
            openSection={settings === 'all' ? undefined : settings}
            onClose={() => setSettings(undefined)}
          />
        )}
        {isLogoutOpen && <LogoutDialog onClose={() => setLogoutOpen(false)} />}
        {/* 跳窗裡的通知也要顯示好友頭像與徽章圖，所以同樣放進 NotificationVisualsContext */}
        {isNotifyOpen && (
          <NotificationVisualsContext value={notificationVisuals}>
            <NotificationPopup onClose={() => setNotifyOpen(false)} />
          </NotificationVisualsContext>
        )}
        {isCalendarOpen && <MoodCalendarDialog onClose={() => setCalendarOpen(false)} />}
        {/* 放在版面上，換頁後提示仍看得到 */}
        <ToastHost />
        <AddToHomePrompt />
        <AddToHomeBanner />
        <PendingDeletionNotice />
        {/* 未上傳的 GPS 紀錄自動重送、紀錄中的恢復（#82） */}
        <RecordingRecovery />
      </AppShell>
      {/* 放在版面外面，導覽的視窗才能疊在側邊選單上面 */}
      <TourGuide />
    </>
  );
}

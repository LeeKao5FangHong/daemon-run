import { useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router';

import { zhTW } from '@/locales/zh-TW';

import { BrandMark } from './BrandMark';
import { MenuEntryGuide, type EntryGuideText } from './EntryGuide';
import { HeaderActionsContext } from './headerActions';
import { IconButton } from './IconButton';
import { Mascot } from './Mascot';
import { MenuDrawer, type MenuProfile } from './MenuDrawer';
import { MusicToggleButton } from './MusicToggleButton';
import { navLinkClass } from './navLinkClass';
import { NotificationLink } from './NotificationLink';
import { BackIcon } from './icons/BackIcon';
import { BellIcon } from './icons/BellIcon';
import { SettingsIcon } from './icons/SettingsIcon';
import { MenuIcon } from './icons/MenuIcon';

// menuLast：側邊選單中排在通知與個人資料之後（桌機導覽列照原順序）
type NavItem = {
  // 選單裡的這一項改開視窗，不換頁
  onSelect?: () => void;
  to: string;
  label: string;
  icon?: ReactNode;
  menuLast?: boolean;
  state?: unknown;
  tourId?: string;
};

type AppShellProps = {
  title: string;
  // 子頁傳入返回事件，頁首左側顯示返回鈕
  onBack?: () => void;
  // 路由由各功能決定，這裡不寫死網址
  navItems: readonly NavItem[];
  // 只出現在側邊選單最下方的項目（上面有分隔線）
  extraMenuItems?: readonly NavItem[];
  notificationsTo: string;
  // 有給時鈴鐺改開視窗；側邊選單的「通知」照舊換頁
  onOpenNotifications?: () => void;
  onLogout?: () => void;
  // 有給時頭像改開視窗
  onOpenProfile?: () => void;
  profileTo: string;
  unreadCount?: number;
  // 頁面自己畫頁首時，手機版不顯示通知與選單；桌機版只在右上角放通知、個人資料與選單。
  // 版面固定為一個畫面高，捲動範圍由頁面自己決定
  hasPageHeader?: boolean;
  // 頁面自帶頁首、但手機版仍要通知與選單（運動紀錄列表）
  hasMobileActions?: boolean;
  // 首頁：不畫頁首列與桌機導覽，只在右上角留通知與選單
  isBare?: boolean;
  // 頁首也放音樂開關（首頁一定有；計時中畫面也要有）
  hasMusicButton?: boolean;
  // 頁首是否放通知鈕（計時頁、通知頁拿掉；選單裡仍有通知）
  hasNotificationButton?: boolean;
  // 取代通知鈕的位置（例如手機版「我的角色」頁放商店鈕）
  headerAction?: ReactNode;
  // 側邊選單的項目與個人資訊；沒給就用導覽項目加通知、個人資料
  drawerItems?: readonly NavItem[];
  menuProfile?: MenuProfile;
  // 手機版入口引導：圈出漢堡按鈕；「打開選單」後標亮最下方的項目
  menuGuide?: EntryGuideText & { onDismiss: () => void };
  children: ReactNode;
};

export function AppShell({
  title,
  onBack,
  navItems,
  extraMenuItems = [],
  notificationsTo,
  onOpenNotifications,
  onLogout,
  onOpenProfile,
  profileTo,
  unreadCount = 0,
  hasPageHeader = false,
  isBare = false,
  hasMusicButton = false,
  hasMobileActions = false,
  hasNotificationButton = true,
  headerAction,
  drawerItems,
  menuProfile,
  menuGuide,
  children,
}: AppShellProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isFooterHighlighted, setFooterHighlighted] = useState(false);
  const menuItems = drawerItems ?? [
    ...navItems.filter((item) => !item.menuLast),
    { to: notificationsTo, label: zhTW.nav.notifications, icon: <BellIcon /> },
    { to: profileTo, label: zhTW.nav.profile, icon: <SettingsIcon /> },
    ...navItems.filter((item) => item.menuLast),
  ];

  const profileLink = (display: string) => (
    <Link
      to={profileTo}
      aria-label={zhTW.nav.profile}
      aria-haspopup={onOpenProfile ? 'dialog' : undefined}
      onClick={(event) => {
        if (!onOpenProfile) return;
        event.preventDefault();
        onOpenProfile();
      }}
      className={`focus-ring size-11 items-center justify-center rounded-full border-2 border-primary bg-sky hover:shadow-hover ${display}`}
    >
      <Mascot pose="avatar" className="size-12 max-w-none" />
    </Link>
  );
  const menuButton = (className?: string) => (
    <IconButton
      aria-label={zhTW.nav.openMenu}
      aria-haspopup="dialog"
      data-menu-button
      onClick={() => setIsMenuOpen(true)}
      className={className}
    >
      <MenuIcon />
    </IconButton>
  );

  return (
    <div
      className={`bg-cream text-primary print:bg-white ${hasPageHeader ? 'flex h-dvh flex-col overflow-hidden print:block print:h-auto print:overflow-visible' : 'min-h-dvh'}`}
    >
      {isBare || hasPageHeader ? (
        // 沒有頁首列：右上角放通知與選單，桌機版左上角放返回（子頁）與個人資料。頁面自帶頁首時只有桌機版顯示
        <header
          className={`pointer-events-none absolute inset-x-0 top-0 z-20 h-18 items-center justify-end gap-3 px-4 *:pointer-events-auto print:hidden lg:px-6 ${hasPageHeader && !hasMobileActions ? 'hidden lg:flex' : 'flex'}`}
        >
          {isBare && <h1 className="sr-only">{title}</h1>}
          {/* 首頁電腦版左上角的品牌區塊，同登入前的畫面 */}
          {isBare && (
            <div className="mr-auto hidden lg:block">
              <BrandMark />
            </div>
          )}
          {onBack && (
            // 手機版的返回鈕由頁面自己的標題列提供
            <IconButton
              aria-label={zhTW.nav.back}
              onClick={onBack}
              className={hasMobileActions ? 'max-lg:hidden' : ''}
            >
              <BackIcon />
            </IconButton>
          )}
          {/* 首頁的頭像緊貼在通知左邊；其他頁面仍在最左 */}
          {profileLink(isBare ? 'hidden lg:inline-flex' : 'mr-auto hidden lg:inline-flex')}
          {/* 音樂開關放在首頁與計時中畫面，在通知左邊 */}
          {(isBare || hasMusicButton) && <MusicToggleButton />}
          {headerAction}
          {hasNotificationButton && (
            <NotificationLink
              to={notificationsTo}
              unreadCount={unreadCount}
              onOpen={onOpenNotifications}
            />
          )}
          {menuButton()}
        </header>
      ) : (
        // 鈴鐺與選單位置比照首頁：pt-0.5 抵銷下框線，垂直中心相同。電腦版大標和其他頁面一樣在頭像右邊
        <header className="flex h-18 shrink-0 items-center gap-3 border-b-2 border-primary bg-surface px-4 pt-0.5 lg:sticky lg:top-0 lg:z-20 lg:px-6">
          {onBack && (
            <IconButton aria-label={zhTW.nav.back} onClick={onBack}>
              <BackIcon />
            </IconButton>
          )}
          {profileLink('hidden lg:inline-flex')}
          <h1 className="min-w-0 flex-1 truncate text-title lg:flex-none">{title}</h1>
          <nav aria-label={zhTW.nav.main} className="hidden flex-1 justify-center gap-2 lg:flex">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.to === '/'} className={navLinkClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          {headerAction}
          {hasNotificationButton && (
            <NotificationLink
              to={notificationsTo}
              unreadCount={unreadCount}
              onOpen={onOpenNotifications}
            />
          )}
          {menuButton()}
        </header>
      )}
      <main
        className={
          hasPageHeader
            ? 'flex min-h-0 flex-1 flex-col'
            : `mx-auto w-full max-w-240 ${isBare ? 'px-6' : 'p-6'}`
        }
      >
        <HeaderActionsContext
          value={
            <div className="flex gap-3 lg:hidden">
              {hasNotificationButton && (
                <NotificationLink
                  to={notificationsTo}
                  unreadCount={unreadCount}
                  onOpen={onOpenNotifications}
                />
              )}
              <IconButton
                aria-label={zhTW.nav.openMenu}
                aria-haspopup="dialog"
                data-menu-button
                onClick={() => setIsMenuOpen(true)}
              >
                <MenuIcon />
              </IconButton>
            </div>
          }
        >
          {children}
        </HeaderActionsContext>
      </main>
      <MenuDrawer
        isOpen={isMenuOpen}
        items={menuItems}
        profile={menuProfile}
        footerItems={extraMenuItems}
        isFooterHighlighted={isFooterHighlighted}
        onClose={() => {
          setIsMenuOpen(false);
          setFooterHighlighted(false);
        }}
        onLogout={onLogout}
      />
      {menuGuide && (
        <MenuEntryGuide
          {...menuGuide}
          onOpenMenu={() => {
            menuGuide.onDismiss();
            setFooterHighlighted(true);
            setIsMenuOpen(true);
          }}
        />
      )}
    </div>
  );
}

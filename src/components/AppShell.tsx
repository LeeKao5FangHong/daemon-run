import { useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router';

import mascotAvatar from '@/assets/mascot/mascot-avatar.png';
import { zhTW } from '@/locales/zh-TW';

import { HeaderActionsContext } from './headerActions';
import { IconButton } from './IconButton';
import { MenuDrawer } from './MenuDrawer';
import { navLinkClass } from './navLinkClass';
import { NotificationLink } from './NotificationLink';
import { BackIcon } from './icons/BackIcon';
import { MenuIcon } from './icons/MenuIcon';

type NavItem = { to: string; label: string };

type AppShellProps = {
  title: string;
  // 子頁傳入返回事件，頁首左側顯示返回鈕
  onBack?: () => void;
  // 路由由各功能決定，這裡不寫死網址
  navItems: readonly NavItem[];
  notificationsTo: string;
  profileTo: string;
  unreadCount?: number;
  // 頁面自己畫頁首時，手機版不顯示通知與選單；桌機版只在右上角放通知、個人資料與選單。
  // 版面固定為一個畫面高，捲動範圍由頁面自己決定
  hasPageHeader?: boolean;
  // 首頁：不畫頁首列與桌機導覽，只在右上角留通知與選單
  isBare?: boolean;
  children: ReactNode;
};

export function AppShell({
  title,
  onBack,
  navItems,
  notificationsTo,
  profileTo,
  unreadCount = 0,
  hasPageHeader = false,
  isBare = false,
  children,
}: AppShellProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuItems = [
    ...navItems,
    { to: notificationsTo, label: zhTW.nav.notifications },
    { to: profileTo, label: zhTW.nav.profile },
  ];

  const profileLink = (display: string) => (
    <Link
      to={profileTo}
      aria-label={zhTW.nav.profile}
      className={`focus-ring size-11 items-center justify-center rounded-full border-2 border-primary bg-sky hover:shadow-hover ${display}`}
    >
      <img src={mascotAvatar} alt="" className="size-12 max-w-none object-contain" />
    </Link>
  );
  const menuButton = (className?: string) => (
    <IconButton
      aria-label={zhTW.nav.openMenu}
      aria-haspopup="dialog"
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
          className={`pointer-events-none absolute inset-x-0 top-0 z-20 h-18 items-center justify-end gap-3 px-4 *:pointer-events-auto print:hidden lg:px-6 ${hasPageHeader ? 'hidden lg:flex' : 'flex'}`}
        >
          {isBare && <h1 className="sr-only">{title}</h1>}
          {onBack && (
            <IconButton aria-label={zhTW.nav.back} onClick={onBack}>
              <BackIcon />
            </IconButton>
          )}
          {profileLink('mr-auto hidden lg:inline-flex')}
          <NotificationLink to={notificationsTo} unreadCount={unreadCount} />
          {menuButton()}
        </header>
      ) : (
        <header className="flex h-18 shrink-0 items-center gap-3 border-b-2 border-primary bg-surface px-4 lg:px-6">
          {onBack && (
            <IconButton aria-label={zhTW.nav.back} onClick={onBack}>
              <BackIcon />
            </IconButton>
          )}
          <h1 className="min-w-0 flex-1 truncate text-title lg:sr-only">{title}</h1>
          <p className="hidden text-title lg:block">{zhTW.app.name}</p>
          <nav aria-label={zhTW.nav.main} className="hidden flex-1 justify-center gap-2 lg:flex">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.to === '/'} className={navLinkClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <NotificationLink to={notificationsTo} unreadCount={unreadCount} />
          {profileLink('hidden lg:inline-flex')}
          {menuButton('lg:hidden')}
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
              <NotificationLink to={notificationsTo} unreadCount={unreadCount} />
              <IconButton
                aria-label={zhTW.nav.openMenu}
                aria-haspopup="dialog"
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
      <MenuDrawer isOpen={isMenuOpen} items={menuItems} onClose={() => setIsMenuOpen(false)} />
    </div>
  );
}

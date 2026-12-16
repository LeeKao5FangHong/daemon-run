import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { expect, it } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import { AppShell } from './AppShell';

function renderShell(unreadCount: number) {
  render(
    <MemoryRouter>
      <AppShell
        title="首頁"
        navItems={[{ to: '/', label: zhTW.nav.home }]}
        notificationsTo="/notifications"
        profileTo="/profile"
        unreadCount={unreadCount}
      >
        內容
      </AppShell>
    </MemoryRouter>,
  );
}

it('FR-NOTI-01 鈴鐺顯示未讀數，超過 99 顯示 99+', () => {
  renderShell(120);

  expect(screen.getByRole('link', { name: zhTW.nav.unread(120) })).toHaveTextContent('99+');
});

it('FR-NOTI-01 沒有未讀時不顯示數字', () => {
  renderShell(0);

  expect(screen.getByRole('link', { name: zhTW.nav.notifications })).toHaveTextContent(/^$/);
});

it('選單可開啟與關閉，目前頁面有標示', async () => {
  renderShell(0);

  await userEvent.click(screen.getByRole('button', { name: zhTW.nav.openMenu }));
  const drawer = screen.getByRole('dialog', { name: zhTW.nav.menu });
  expect(within(drawer).getByRole('link', { name: zhTW.nav.home })).toHaveAttribute(
    'aria-current',
    'page',
  );

  await userEvent.click(within(drawer).getByRole('button', { name: zhTW.nav.closeMenu }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('頁面自帶頁首時，手機版不顯示框架頁首，桌機版只有通知、個人資料與選單', () => {
  render(
    <MemoryRouter>
      <AppShell
        title="運動紀錄"
        onBack={() => {}}
        hasPageHeader
        navItems={[{ to: '/', label: zhTW.nav.home }]}
        notificationsTo="/notifications"
        profileTo="/profile"
      >
        內容
      </AppShell>
    </MemoryRouter>,
  );

  expect(screen.queryByRole('heading', { name: '運動紀錄' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: zhTW.nav.back })).toBeInTheDocument();
  expect(screen.getByRole('banner')).toHaveClass('hidden', 'lg:flex');
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: zhTW.nav.notifications })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: zhTW.nav.profile })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: zhTW.nav.openMenu })).toBeInTheDocument();
});

it('首頁模式只留通知與選單，沒有導覽列', () => {
  render(
    <MemoryRouter>
      <AppShell
        isBare
        title="首頁"
        navItems={[{ to: '/', label: zhTW.nav.home }]}
        notificationsTo="/notifications"
        profileTo="/profile"
      >
        內容
      </AppShell>
    </MemoryRouter>,
  );

  expect(screen.getByRole('link', { name: zhTW.nav.notifications })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: zhTW.nav.openMenu })).toBeInTheDocument();
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  // 品牌區塊與個人資料只在桌機版顯示
  expect(screen.getByText(zhTW.app.tagline).closest('.lg\\:block')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: zhTW.nav.profile })).toHaveClass(
    'hidden',
    'lg:inline-flex',
  );
});

it('NFR-COM-05 運動紀錄列表在手機版保留通知與選單', async () => {
  render(
    <MemoryRouter>
      <AppShell
        title="運動紀錄"
        onBack={() => {}}
        hasPageHeader
        hasMobileActions
        navItems={[{ to: '/', label: zhTW.nav.home }]}
        notificationsTo="/notifications"
        profileTo="/profile"
      >
        內容
      </AppShell>
    </MemoryRouter>,
  );

  expect(screen.getByRole('banner')).not.toHaveClass('hidden');
  expect(screen.getByRole('button', { name: zhTW.nav.back })).toHaveClass('max-lg:hidden');
  expect(screen.getByRole('link', { name: zhTW.nav.notifications })).toHaveAttribute(
    'href',
    '/notifications',
  );
  await userEvent.click(screen.getByRole('button', { name: zhTW.nav.openMenu }));
  expect(screen.getByRole('dialog', { name: zhTW.nav.menu })).toBeInTheDocument();
});

it('最近刪除放在側邊選單最下方，在其他項目之後', async () => {
  render(
    <MemoryRouter>
      <AppShell
        title="運動紀錄"
        navItems={[{ to: '/', label: zhTW.nav.home }]}
        extraMenuItems={[{ to: '/history/deleted', label: zhTW.history.recentlyDeleted }]}
        notificationsTo="/notifications"
        profileTo="/profile"
      >
        內容
      </AppShell>
    </MemoryRouter>,
  );

  expect(
    screen.queryByRole('link', { name: zhTW.history.recentlyDeleted }),
  ).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: zhTW.nav.openMenu }));
  const links = within(screen.getByRole('dialog', { name: zhTW.nav.menu })).getAllByRole('link');
  expect(links.map((link) => link.textContent)).toEqual([
    zhTW.nav.home,
    zhTW.nav.notifications,
    zhTW.nav.profile,
    zhTW.history.recentlyDeleted,
  ]);
});

it('選單中有圖示的項目在前，沒有圖示的（menuLast）排在通知與個人資料之後', async () => {
  render(
    <MemoryRouter>
      <AppShell
        title="首頁"
        navItems={[
          { to: '/', label: zhTW.nav.home, icon: <svg data-testid="home-icon" /> },
          { to: '/components', label: zhTW.nav.components, menuLast: true },
        ]}
        notificationsTo="/notifications"
        profileTo="/profile"
      >
        內容
      </AppShell>
    </MemoryRouter>,
  );

  await userEvent.click(screen.getByRole('button', { name: zhTW.nav.openMenu }));
  const menu = within(screen.getByRole('dialog', { name: zhTW.nav.menu }));
  expect(menu.getAllByRole('link').map((link) => link.textContent)).toEqual([
    zhTW.nav.home,
    zhTW.nav.notifications,
    zhTW.nav.profile,
    zhTW.nav.components,
  ]);
  expect(menu.getByTestId('home-icon')).toBeInTheDocument();
});

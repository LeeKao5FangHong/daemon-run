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
  // 個人資料只在桌機版顯示
  expect(screen.getByRole('link', { name: zhTW.nav.profile })).toHaveClass(
    'hidden',
    'lg:inline-flex',
  );
});

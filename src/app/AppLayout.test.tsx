import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import { AppLayout } from './AppLayout';

// 版面上的 RecordingRecovery 要讀目前使用者（正式畫面由 AuthProvider 提供）
vi.mock('@/features/user', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useAuth: () => ({ user: null, status: 'signedOut' }),
}));

function renderAt(url: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="*" element={<p>頁面內容</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

// 頁面自己畫頁首時，手機版的通知與選單按鈕靠 hidden 隱藏（lg:flex 才顯示）
const isHiddenOnMobile = () => screen.getByRole('banner').className.split(' ').includes('hidden');

async function menuLinks() {
  await userEvent.click(screen.getByRole('button', { name: zhTW.nav.openMenu }));
  return within(screen.getByRole('dialog', { name: zhTW.nav.menu })).getAllByRole('link');
}

afterEach(cleanup);

describe('NFR-COM-05 手機版頁首的通知與選單按鈕', () => {
  it.each(['/history', '/history/deleted', '/history/a1'])('%s 手機版有通知與選單按鈕', (url) => {
    renderAt(url);
    expect(isHiddenOnMobile()).toBe(false);
    expect(screen.getByRole('link', { name: new RegExp(zhTW.nav.notifications) })).toBeVisible();
    expect(screen.getByRole('button', { name: zhTW.nav.openMenu })).toBeVisible();
  });

  it('建立紀錄頁手機版不加這兩個按鈕', () => {
    renderAt('/record/new');
    expect(isHiddenOnMobile()).toBe(true);
  });
});

describe('選單最下方的項目', () => {
  it('運動紀錄列表與最近刪除頁：最下方是「最近刪除」', async () => {
    renderAt('/history');
    const links = await menuLinks();
    expect(links.at(-1)).toHaveTextContent(zhTW.history.recentlyDeleted);
    expect(links.at(-1)).toHaveAttribute('href', '/history/deleted');
  });

  it('紀錄詳情頁：最下方是「編修紀錄」，連到 ?edits=1', async () => {
    renderAt('/history/a1');
    const links = await menuLinks();
    expect(links.at(-1)).toHaveTextContent(zhTW.detail.editHistory);
    expect(links.at(-1)).toHaveAttribute('href', '/history/a1?edits=1');
    expect(links.map((link) => link.textContent)).not.toContain(zhTW.history.recentlyDeleted);
  });

  it('其他頁面沒有這兩項', async () => {
    renderAt('/profile');
    const names = (await menuLinks()).map((link) => link.textContent);
    expect(names).not.toContain(zhTW.history.recentlyDeleted);
    expect(names).not.toContain(zhTW.detail.editHistory);
  });
});

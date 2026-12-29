import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { notifyApi } from '@/features/notify/api';
import { userApi } from '@/features/user/api';
import { zhTW } from '@/locales/zh-TW';
import type { Profile } from '@/types/api/account';

import { AppLayout } from './AppLayout';

// 版面上的 RecordingRecovery 要讀目前使用者（正式畫面由 AuthProvider 提供）
vi.mock('@/features/user', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useAuth: () => ({ user: null, status: 'signedOut' }),
}));

function renderAt(url: string) {
  render(
    // 不重試：讀取失敗的情境要馬上看到失敗後的畫面
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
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

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

describe('鈴鐺的通知視窗', () => {
  it('好友通知和通知頁一樣顯示好友頭像（視窗也在通知圖示的提供範圍內）', async () => {
    vi.spyOn(notifyApi, 'getNotifications').mockResolvedValue({
      items: [
        {
          id: 'n1',
          type: 'friend_nudge',
          title: '好友提醒',
          body: '小愛 提醒你去運動！',
          link: null,
          createdAt: Date.now(),
          readAt: null,
          icon: {
            kind: 'friend',
            friendId: 'f1',
            look: {
              colorId: 'default',
              faceId: null,
              hatId: null,
              accessoryId: null,
              sockId: null,
              specialId: null,
            },
          },
        },
      ],
      nextCursor: null,
      unreadCount: 1,
    });
    renderAt('/history');
    await userEvent.click(screen.getByRole('link', { name: new RegExp(zhTW.nav.notifications) }));
    const popup = await screen.findByRole('dialog', { name: zhTW.nav.notifications });
    await within(popup).findByText('好友提醒');
    expect(popup.querySelector('[data-icon="friend"]')).not.toBeNull();
  });
});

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

// 首頁由版面自己繪製並要求登入，這裡只看選單，改用一般頁面
const MENU_PAGE = '/history';

describe('漢堡選單統一（Penpot 65）', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('選單頭像旁的名稱是個人資料的暱稱', async () => {
    vi.spyOn(userApi, 'getProfile').mockResolvedValue({ nickname: '小跑' } as Profile);
    renderAt(MENU_PAGE);
    await userEvent.click(screen.getByRole('button', { name: zhTW.nav.openMenu }));

    const menu = screen.getByRole('dialog', { name: zhTW.nav.menu });
    expect(await within(menu).findByText('小跑')).toBeInTheDocument();
    expect(within(menu).queryByText('Esther')).not.toBeInTheDocument();
  });

  it('讀不到個人資料時不顯示名稱，頭像區只有吉祥物，連結仍有可念出的名稱', async () => {
    const getProfile = vi.spyOn(userApi, 'getProfile').mockRejectedValue(new Error('E_500'));
    renderAt(MENU_PAGE);
    await userEvent.click(screen.getByRole('button', { name: zhTW.nav.openMenu }));
    // 等失敗的請求結束、畫面更新後才檢查，免得在還沒顯示任何東西時就通過
    await waitFor(() => expect(getProfile).toHaveBeenCalled());
    await act(() => getProfile.mock.results[0].value.catch(() => undefined));

    const menu = screen.getByRole('dialog', { name: zhTW.nav.menu });
    const head = within(menu)
      .getAllByRole('link')
      .find((link) => link.getAttribute('href') === '/profile?section=profile');
    expect(head).toBeDefined();
    expect(head).toHaveTextContent(/^$/);
    expect(head?.querySelector('svg, img')).not.toBeNull();
    // 沒有名稱時仍要讓螢幕閱讀器念得出連結用途（NFR-COM-06）
    expect(head).toHaveAccessibleName(zhTW.nav.profile);
  });

  it('正式環境的選單與導覽列沒有「元件展示」', async () => {
    vi.spyOn(userApi, 'getProfile').mockReturnValue(new Promise(() => undefined));
    vi.stubEnv('DEV', false);
    renderAt(MENU_PAGE);

    expect(screen.queryByRole('link', { name: zhTW.nav.components })).not.toBeInTheDocument();
    const links = await menuLinks();
    expect(links.map((link) => link.textContent)).not.toContain(zhTW.nav.components);
  });

  it('開發環境的選單有「元件展示」', async () => {
    vi.spyOn(userApi, 'getProfile').mockReturnValue(new Promise(() => undefined));
    vi.stubEnv('DEV', true);
    renderAt(MENU_PAGE);

    const links = await menuLinks();
    expect(links.map((link) => link.textContent)).toContain(zhTW.nav.components);
  });
});

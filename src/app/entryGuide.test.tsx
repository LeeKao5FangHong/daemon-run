import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ActivityDetailRoute } from './ActivityDetailRoute';
import { activityApi } from '@/features/history/api';
import { requestEntryGuide, resetEntryGuides } from '@/lib/entryGuideStore';
import { zhTW } from '@/locales/zh-TW';

import { AppLayout } from './AppLayout';
import { HistoryRoute } from './HistoryRoute';

const auth = vi.hoisted(() => ({ userId: 'u1' }));
vi.mock('@/features/user', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useAuth: () => ({ user: { id: auth.userId }, status: 'signedIn' }),
}));

const { entryGuide } = zhTW;

function renderAt(url: string, page = <p>頁面內容</p>) {
  const router = createMemoryRouter(
    [{ element: <AppLayout />, children: [{ path: '*', element: page }] }],
    { initialEntries: [url] },
  );
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

function useDesktop() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(min-width: 1024px)',
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

const request = (kind: 'recentlyDeleted' | 'editHistory') => act(() => requestEntryGuide(kind));
const guide = (title: string) => screen.queryByRole('dialog', { name: title });
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const menu = () => within(screen.getByRole('dialog', { name: zhTW.nav.menu }));

afterEach(() => {
  resetEntryGuides();
  localStorage.clear();
  auth.userId = 'u1';
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('手機版入口引導', () => {
  it('AC-EDIT-19 刪除後在列表頁顯示提示卡，「打開選單」標亮「最近刪除」', async () => {
    renderAt('/history');
    expect(guide(entryGuide.recentlyDeleted.title)).not.toBeInTheDocument();
    request('recentlyDeleted');

    expect(guide(entryGuide.recentlyDeleted.title)).toHaveAccessibleDescription(
      entryGuide.recentlyDeleted.mobile,
    );
    await click(entryGuide.openMenu);

    expect(guide(entryGuide.recentlyDeleted.title)).not.toBeInTheDocument();
    const item = menu().getByRole('link', { name: zhTW.history.recentlyDeleted });
    expect(item).toHaveClass('ring-lime');

    // 收起再開就不再標亮
    await click(zhTW.nav.closeMenu);
    await click(zhTW.nav.openMenu);
    expect(menu().getByRole('link', { name: zhTW.history.recentlyDeleted })).not.toHaveClass(
      'ring-lime',
    );
  });

  it('AC-EDIT-20 儲存編輯後在詳情頁顯示提示卡，「打開選單」標亮「編修紀錄」', async () => {
    renderAt('/history/a1');
    request('editHistory');

    expect(guide(entryGuide.editHistory.title)).toHaveAccessibleDescription(
      entryGuide.editHistory.mobile,
    );
    await click(entryGuide.openMenu);

    const item = menu().getByRole('link', { name: zhTW.detail.editHistory });
    expect(item).toHaveClass('ring-lime');
    expect(item).toHaveAttribute('href', '/history/a1?edits=1');
  });

  it('AC-EDIT-22 按「知道了」後，再次刪除不再出現', async () => {
    renderAt('/history');
    request('recentlyDeleted');
    await click(entryGuide.gotIt);
    request('recentlyDeleted');

    expect(guide(entryGuide.recentlyDeleted.title)).not.toBeInTheDocument();
  });

  it('FR-EDIT-18 換一個帳號各自計算', async () => {
    const router = renderAt('/history');
    request('recentlyDeleted');
    await click(entryGuide.gotIt);

    auth.userId = 'u2';
    await act(() => router.navigate('/history?sort=startAsc'));
    request('recentlyDeleted');

    expect(guide(entryGuide.recentlyDeleted.title)).toBeInTheDocument();
  });

  it('不在列表頁時先不顯示，回到列表頁才出現', async () => {
    const router = renderAt('/history/a1');
    request('recentlyDeleted');
    expect(screen.queryByRole('dialog', { name: entryGuide.recentlyDeleted.title })).toBeNull();

    await act(() => router.navigate('/history'));

    expect(guide(entryGuide.recentlyDeleted.title)).toBeInTheDocument();
  });
});

describe('引導的觸發點', () => {
  it('AC-EDIT-22 在列表批次刪除成功後顯示引導', async () => {
    vi.spyOn(activityApi, 'deleteActivities').mockResolvedValue();
    renderAt('/history', <HistoryRoute />);
    const list = await screen.findByRole('list', { name: zhTW.history.listLabel });
    await click(zhTW.history.select);
    await userEvent.click(
      within(list).getAllByRole('button', {
        name: new RegExp(`^${zhTW.history.selectRecord('')}`),
      })[0],
    );
    await userEvent.click(
      screen.getByRole('button', { name: new RegExp(`^${zhTW.history.delete}`) }),
    );
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: new RegExp(`^${zhTW.history.delete}`),
      }),
    );

    expect(
      await screen.findByRole('dialog', { name: entryGuide.recentlyDeleted.title }),
    ).toBeInTheDocument();
  });

  it('AC-EDIT-19 在詳情頁刪除後回到列表並顯示引導', async () => {
    vi.spyOn(activityApi, 'deleteActivities').mockResolvedValue();
    const router = createMemoryRouter(
      [
        {
          element: <AppLayout />,
          children: [
            { path: '/history', element: <p>列表</p> },
            { path: '/history/:activityId', element: <ActivityDetailRoute /> },
          ],
        },
      ],
      { initialEntries: ['/history/sample-1'] },
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    await userEvent.click(await screen.findByRole('button', { name: zhTW.detail.delete }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: new RegExp(`^${zhTW.history.delete}`),
      }),
    );

    expect(
      await screen.findByRole('dialog', { name: entryGuide.recentlyDeleted.title }),
    ).toBeInTheDocument();
  });

  it('AC-EDIT-20 儲存編輯成功後顯示引導', async () => {
    const now = Date.parse('2026-12-10T10:00:00Z');
    vi.spyOn(activityApi, 'getActivity').mockResolvedValue({
      id: 'a1',
      type: 'run',
      title: '晨跑',
      startedAt: now,
      endedAt: now + 1_800_000,
      distanceM: 4800,
      avgSpeedMps: 2.6,
      kcal: 300,
      isHidden: false,
      mood: null,
      note: null,
      route: null,
      source: 'manual',
      movingSec: 1800,
      localDate: '2026-12-10',
      ascentM: null,
      weightKg: 60,
      kcalBreakdown: [],
      segments: [],
      tagNames: [],
      version: 1,
      edits: [],
    });
    vi.spyOn(activityApi, 'updateActivity').mockResolvedValue();
    const router = createMemoryRouter(
      [
        {
          element: <AppLayout />,
          children: [{ path: '/history/:activityId', element: <ActivityDetailRoute /> }],
        },
      ],
      { initialEntries: ['/history/a1'] },
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    await userEvent.click(await screen.findByRole('button', { name: zhTW.detail.edit }));
    await click(zhTW.record.save);
    await click(zhTW.record.confirm);

    expect(
      await screen.findByRole('dialog', { name: entryGuide.editHistory.title }),
    ).toBeInTheDocument();
  });
});

describe('桌機版入口引導', () => {
  it('AC-EDIT-21 在「最近刪除」按鈕旁提示，按「知道了」後關閉、按鈕仍在', async () => {
    useDesktop();
    renderAt('/history', <HistoryRoute />);
    request('recentlyDeleted');

    expect(screen.getByText(entryGuide.recentlyDeleted.desktop)).toBeInTheDocument();
    await click(entryGuide.gotIt);

    expect(screen.queryByText(entryGuide.recentlyDeleted.desktop)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: zhTW.history.recentlyDeleted })).toBeInTheDocument();
  });

  it('AC-EDIT-23 手機版看過後，桌機不再提示', async () => {
    const router = renderAt('/history');
    request('recentlyDeleted');
    await click(entryGuide.gotIt);

    useDesktop();
    await act(() => router.navigate('/history?sort=startAsc'));
    request('recentlyDeleted');

    expect(screen.queryByText(entryGuide.recentlyDeleted.title)).not.toBeInTheDocument();
  });

  it('AC-EDIT-24 編輯後不出現編修紀錄的引導', () => {
    useDesktop();
    renderAt('/history/a1');
    request('editHistory');

    expect(screen.queryByText(entryGuide.editHistory.title)).not.toBeInTheDocument();
  });
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { zhTW } from '@/locales/zh-TW';
import type { FriendRequest } from '@/types/api/friends';

import { friendApi } from '../api';
import { HomeFriendButton, HomeFriendTile } from './HomeFriendButton';

const request = {
  id: '6f1d1c1a-0001-4a7e-9d10-000000000001',
  fromName: '小豆',
  fromLook: { colorId: 'c', accessories: {} },
  createdAt: 1,
} as unknown as FriendRequest;

const alertName = zhTW.friend.requests.hasRequests;

function renderWith(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe.each([
  ['手機版方塊', <HomeFriendTile key="tile" className="tile" />],
  ['電腦版大按鈕', <HomeFriendButton key="button" />],
])('首頁好友%s', (_name, element) => {
  it('沒有好友申請：不顯示「!」', async () => {
    vi.spyOn(friendApi, 'listRequests').mockResolvedValue([]);
    renderWith(element);
    await waitFor(() => expect(friendApi.listRequests).toHaveBeenCalled());
    expect(screen.getByRole('link', { name: zhTW.menu.friends })).toHaveAttribute(
      'href',
      '/friends',
    );
    expect(screen.queryByText(alertName)).toBeNull();
  });

  it('有好友申請：顯示紅色「!」，全部處理完（同意或婉拒）才消失', async () => {
    const spy = vi.spyOn(friendApi, 'listRequests').mockResolvedValue([request]);
    const client = renderWith(element);
    const link = await screen.findByRole('link', { name: new RegExp(alertName) });
    expect(link.querySelector('circle[fill="#ff7a7a"]')).not.toBeNull();

    // 申請處理完之後，好友申請清單重讀變空
    spy.mockResolvedValue([]);
    await client.invalidateQueries();
    await waitFor(() => expect(screen.queryByText(alertName)).toBeNull());
  });
});

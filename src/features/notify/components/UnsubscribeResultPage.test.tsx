import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';

import { AuthContext, type AuthStatus } from '@/features/user/authContext';
import { ApiError } from '@/lib/apiError';

import { notifyApi } from '../api';
import { UnsubscribeResultPage } from './UnsubscribeResultPage';

afterEach(() => {
  vi.restoreAllMocks();
});

function renderAt(path: string, status: AuthStatus = 'signedOut') {
  const router = createMemoryRouter(
    [
      { path: '/unsubscribe', element: <UnsubscribeResultPage /> },
      { path: '/notifications/settings', element: <p>通知設定頁</p> },
      { path: '/', element: <p>首頁</p> },
    ],
    { initialEntries: [path] },
  );
  render(
    <StrictMode>
      <QueryClientProvider client={new QueryClient()}>
        <AuthContext value={{ user: null, status, login: vi.fn(), logout: vi.fn() }}>
          <RouterProvider router={router} />
        </AuthContext>
      </QueryClientProvider>
    </StrictMode>,
  );
  return { router };
}

it('AC-NOTI-06 未登入點擊退訂連結：顯示已退訂與退訂的信箱', async () => {
  const unsubscribe = vi
    .spyOn(notifyApi, 'unsubscribe')
    .mockResolvedValue({ maskedEmail: 'm***@example.com' });
  renderAt('/unsubscribe?token=abc.def');

  expect(await screen.findByRole('heading', { name: '已取消訂閱每週摘要' })).toBeInTheDocument();
  expect(screen.getByText(/m\*\*\*@example\.com/)).toBeInTheDocument();
  expect(screen.getByText(/App 內的通知不受影響/)).toBeInTheDocument();
  expect(screen.getByText('前往通知設定需要先登入')).toBeInTheDocument();
  // 連結只能用一次：StrictMode 重複掛載也只送一次
  expect(unsubscribe).toHaveBeenCalledOnce();
  expect(unsubscribe).toHaveBeenCalledWith('abc.def');
});

it('退訂成功後可前往通知設定；已登入時不顯示需要登入的提示', async () => {
  const user = userEvent.setup();
  vi.spyOn(notifyApi, 'unsubscribe').mockResolvedValue({ maskedEmail: 'm***@example.com' });
  const { router } = renderAt('/unsubscribe?token=abc.def', 'signedIn');

  await user.click(await screen.findByRole('button', { name: '到通知設定調整' }));
  expect(router.state.location.pathname).toBe('/notifications/settings');
  expect(screen.queryByText('前往通知設定需要先登入')).not.toBeInTheDocument();
});

it('處理中顯示「正在處理退訂…」', async () => {
  vi.spyOn(notifyApi, 'unsubscribe').mockReturnValue(new Promise(() => undefined));
  renderAt('/unsubscribe?token=abc.def');
  expect(await screen.findByRole('heading', { name: '正在處理退訂…' })).toBeInTheDocument();
});

it('NFR-NOTI-04 連結過期或用過：顯示連結已失效，可登入前往通知設定或回到首頁', async () => {
  const user = userEvent.setup();
  vi.spyOn(notifyApi, 'unsubscribe').mockRejectedValue(
    new ApiError(410, 'unsubscribe_link_invalid'),
  );
  const { router } = renderAt('/unsubscribe?token=used');

  expect(await screen.findByRole('heading', { name: '這個退訂連結已失效' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '登入並前往通知設定' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '回到首頁' }));
  expect(router.state.location.pathname).toBe('/');
});

it('網址沒有 token 時直接顯示連結已失效，不送出', async () => {
  const unsubscribe = vi.spyOn(notifyApi, 'unsubscribe');
  renderAt('/unsubscribe');
  expect(await screen.findByRole('heading', { name: '這個退訂連結已失效' })).toBeInTheDocument();
  expect(unsubscribe).not.toHaveBeenCalled();
});

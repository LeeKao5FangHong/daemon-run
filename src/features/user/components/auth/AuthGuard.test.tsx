import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';

import { authService } from '@/lib/auth';

import { AuthGuard } from './AuthGuard';
import { AuthProvider } from './AuthProvider';

const USER = {
  id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
  email: 'ming@example.com',
  emailVerified: true,
  hasProfile: true,
};

afterEach(() => {
  vi.restoreAllMocks();
});

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      {
        element: <AuthGuard require="signedIn" />,
        children: [
          { path: '/', element: <p>首頁內容</p> },
          { path: '/history', element: <p>歷史紀錄</p> },
        ],
      },
      {
        element: <AuthGuard require="signedOut" />,
        children: [{ path: '/login', element: <p>登入頁</p> }],
      },
    ],
    { initialEntries: [path] },
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return router;
}

it('FR-AUTH-06 未登入時導向登入頁，並記住原本要去的頁面', async () => {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(null);
  const router = renderAt('/history');

  expect(await screen.findByText('登入頁')).toBeInTheDocument();
  expect(screen.queryByText('歷史紀錄')).not.toBeInTheDocument();
  expect(router.state.location.state).toMatchObject({ from: { pathname: '/history' } });
});

it('已登入時可以看到頁面', async () => {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(USER);
  renderAt('/history');

  expect(await screen.findByText('歷史紀錄')).toBeInTheDocument();
});

it('已登入時開啟登入頁會回到首頁', async () => {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(USER);
  renderAt('/login');

  expect(await screen.findByText('首頁內容')).toBeInTheDocument();
  expect(screen.queryByText('登入頁')).not.toBeInTheDocument();
});

it('確認登入狀態期間不顯示頁面內容', () => {
  vi.spyOn(authService, 'getCurrentUser').mockReturnValue(new Promise(() => {}));
  renderAt('/history');

  expect(screen.queryByText('歷史紀錄')).not.toBeInTheDocument();
  expect(screen.queryByText('登入頁')).not.toBeInTheDocument();
});

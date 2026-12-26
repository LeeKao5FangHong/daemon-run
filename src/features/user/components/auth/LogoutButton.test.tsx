import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/apiError';
import { authService } from '@/lib/auth';

import { AuthGuard } from './AuthGuard';
import { AuthProvider } from './AuthProvider';
import { LogoutButton } from './LogoutButton';

const USER = {
  id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
  email: 'ming@example.com',
  emailVerified: true,
  hasProfile: true,
  hasPassword: true,
  googleLinked: false,
};

afterEach(() => {
  vi.restoreAllMocks();
});

function renderApp(queryClient: QueryClient) {
  const router = createMemoryRouter(
    [
      {
        element: <AuthGuard require="signedIn" />,
        children: [
          { path: '/', element: <p>首頁內容</p> },
          {
            path: '/profile',
            element: (
              <>
                <p>設定頁</p>
                <LogoutButton />
              </>
            ),
          },
        ],
      },
      { path: '/login', element: <p>登入頁</p> },
      { path: '/welcome', element: <p>歡迎頁</p> },
    ],
    { initialEntries: ['/', '/profile'], initialIndex: 1 },
  );
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return router;
}

it('AC-AUTH-10 登出後回到登入頁，按上一頁也看不到紀錄', async () => {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(USER);
  vi.spyOn(authService, 'logout').mockResolvedValue();
  const queryClient = new QueryClient();
  queryClient.setQueryData(['activities', 'list'], [{ id: 'a1' }]);
  const router = renderApp(queryClient);

  await userEvent.click(await screen.findByRole('button', { name: '登出' }));
  expect(await screen.findByText('登入頁')).toBeInTheDocument();
  expect(queryClient.getQueryData(['activities', 'list'])).toBeUndefined();

  await router.navigate(-1);

  // 上一頁是首頁，但未登入會被 AuthGuard 導到歡迎畫面（FR-AUTH-14）
  await waitFor(() => expect(router.state.location.pathname).toBe('/welcome'));
  expect(screen.queryByText('首頁內容')).not.toBeInTheDocument();
});

it('登出失敗時留在原頁並提示', async () => {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(USER);
  vi.spyOn(authService, 'logout').mockRejectedValue(new ApiError(0, 'network'));
  renderApp(new QueryClient());

  await userEvent.click(await screen.findByRole('button', { name: '登出' }));

  expect(await screen.findByText('登出失敗，請稍後再試')).toBeInTheDocument();
  expect(screen.getByText('設定頁')).toBeInTheDocument();
});

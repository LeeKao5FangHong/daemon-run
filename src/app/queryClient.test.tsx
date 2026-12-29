import { useMutation, useQuery } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';

import { AuthGuard } from '@/features/user';
import { authService, type CurrentUser } from '@/lib/auth';
import { ApiError } from '@/lib/apiError';

import { Providers } from './providers';

const USER: CurrentUser = {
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

// 其他裝置改了密碼後，這個裝置的登入 Cookie 已失效，API 回 unauthorized
function ExpiredQueryPage() {
  useQuery({
    queryKey: ['activities', 'list'],
    queryFn: () => Promise.reject(new ApiError(401, 'unauthorized')),
    retry: false,
  });
  return <p>紀錄頁</p>;
}

function ExpiredMutationPage() {
  const save = useMutation({ mutationFn: () => Promise.reject(new ApiError(401, 'unauthorized')) });
  return (
    <button type="button" onClick={() => save.mutate()}>
      儲存
    </button>
  );
}

function renderAt(page: React.ReactNode) {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(USER);
  const router = createMemoryRouter(
    [
      {
        element: <AuthGuard require="signedIn" />,
        children: [{ path: '/history', element: page }],
      },
      { path: '/login', element: <p>登入頁</p> },
    ],
    { initialEntries: ['/history'] },
  );
  render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  );
  return router;
}

function FailingPage() {
  const { isError } = useQuery({
    queryKey: ['x'],
    queryFn: () => Promise.reject(new ApiError(500, 'unknown')),
    retry: false,
  });
  return <p>{isError ? '載入失敗' : '載入中'}</p>;
}

it('AC-ACC-02 其他裝置改密碼後，下次操作 API 回未登入時導回登入頁', async () => {
  const router = renderAt(<ExpiredQueryPage />);

  expect(await screen.findByText('登入頁')).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/login');
});

it('NFR-ACC-02 送出操作時回未登入，也導回登入頁', async () => {
  renderAt(<ExpiredMutationPage />);

  await userEvent.click(await screen.findByRole('button', { name: '儲存' }));

  expect(await screen.findByText('登入頁')).toBeInTheDocument();
});

it('其他錯誤不會登出', async () => {
  renderAt(<FailingPage />);

  expect(await screen.findByText('載入失敗')).toBeInTheDocument();
  expect(screen.queryByText('登入頁')).not.toBeInTheDocument();
});

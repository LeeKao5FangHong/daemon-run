import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';

import { AddToHomePrompt } from './AddToHomePrompt';

const platform = vi.hoisted(() => ({ isNative: false }));
vi.mock('@/lib/platform', () => ({ isNativeApp: () => platform.isNative }));

afterEach(() => {
  vi.unstubAllGlobals();
  platform.isNative = false;
});

function renderAt(state: unknown) {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: (
          <>
            <p>首頁</p>
            <AddToHomePrompt />
          </>
        ),
      },
    ],
    { initialEntries: [{ pathname: '/', state }] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

it('一般進入首頁時不跳出', () => {
  renderAt(null);

  expect(screen.getByText('首頁')).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('AC-AUTH-14 建立角色完成進首頁時跳出教學，按「知道了」關閉', async () => {
  const user = userEvent.setup();
  const router = renderAt({ justRegistered: true });

  expect(screen.getByRole('dialog', { name: '加到主畫面' })).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: '知道了' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  // 清掉 router state，重新整理或返回時不再跳出
  expect(router.state.location.state).toBeNull();
});

it('寬版網頁不跳出', () => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query !== 'print',
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  renderAt({ justRegistered: true });

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('App 裡不跳出：App 本身就在主畫面（#238）', () => {
  platform.isNative = true;
  renderAt({ justRegistered: true });

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

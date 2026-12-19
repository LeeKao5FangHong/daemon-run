import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { expect, it } from 'vitest';

import { AddToHomePrompt } from './AddToHomePrompt';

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

it('FR-AUTH-13 瀏覽器沒有安裝提示時顯示手動加入說明，按「立即加入」關閉', async () => {
  const user = userEvent.setup();
  const router = renderAt({ justRegistered: true });

  expect(screen.getByRole('dialog', { name: '加到主畫面' })).toHaveTextContent(
    '點選瀏覽器「分享」→「加入主畫面」',
  );

  await user.click(screen.getByRole('button', { name: '立即加入' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  // 清掉 router state，重新整理或返回時不再跳出
  expect(router.state.location.state).toBeNull();
});

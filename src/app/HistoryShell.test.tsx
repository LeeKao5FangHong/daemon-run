import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import { HistoryShell } from './HistoryShell';

function renderAt(url: string) {
  const router = createMemoryRouter(
    [
      {
        element: <HistoryShell />,
        children: [
          { path: '/history', element: null },
          { path: '/record/new', element: <p>建立內容</p> },
        ],
      },
    ],
    { initialEntries: [url] },
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

function useDesktop() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width'),
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

describe('HistoryShell', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('手機版建立紀錄是整頁，沒有面板與列表', () => {
    renderAt('/record/new');

    expect(screen.getByText('建立內容')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });

  it('桌機版建立紀錄是蓋在列表上的視窗，點視窗外回到列表', async () => {
    useDesktop();
    const router = renderAt('/record/new');

    expect(screen.getByRole('dialog', { name: zhTW.record.createTitle })).toHaveTextContent(
      '建立內容',
    );
    expect(screen.getByRole('searchbox', { hidden: true })).toBeInTheDocument();
    // jsdom 的元素範圍是 0，點在 (10, 10) 就是視窗外
    fireEvent.click(screen.getByRole('dialog'), { clientX: 10, clientY: 10 });

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/history'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

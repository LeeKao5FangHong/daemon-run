import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';

import { authService } from '@/lib/auth';
import { zhTW } from '@/locales/zh-TW';

import { Providers } from './providers';
import { routes } from './router';

// 路由表在載入時就依開關決定，所以關閉的情況獨立一個檔案；開啟的情況見 router.test.tsx
vi.mock('@/lib/testTools', () => ({ isTestToolsEnabled: false }));

// 第一次渲染要載入整個路由的頁面與背景，時間限制同 router.test.tsx
const SLOW_RENDER_MS = 5000;
vi.setConfig({ testTimeout: 15_000 });

afterEach(() => {
  vi.restoreAllMocks();
});

it('NFR-COM-14 測試功能關閉時，開啟 /components 顯示找不到頁面', async () => {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(null);
  const router = createMemoryRouter(routes, { initialEntries: ['/components'] });
  render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  );

  expect(
    await screen.findByRole('heading', { name: zhTW.notFound.title }, { timeout: SLOW_RENDER_MS }),
  ).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: '按鈕' })).not.toBeInTheDocument();
});

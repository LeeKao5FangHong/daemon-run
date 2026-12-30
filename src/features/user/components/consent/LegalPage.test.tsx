import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';

import type * as LegalModule from '@/lib/legal';
import { loadLegalVersions } from '@/lib/legal';
import type { LegalFile } from '@/lib/legalMarkdown';
import { currentVersion, type LegalDocument } from '@/types/legal';

import { LegalPage } from './LegalPage';

vi.mock('@/lib/legal', async (importActual) => {
  const actual = await importActual<typeof LegalModule>();
  return { ...actual, loadLegalVersions: vi.fn(actual.loadLegalVersions) };
});

const version = (date: string, summary: string, text: string): LegalFile => ({
  version: date,
  summary,
  requiresConsent: true,
  blocks: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

beforeEach(() => {
  vi.mocked(loadLegalVersions).mockClear();
});

function renderPage(document: LegalDocument, path: string) {
  const root = `/${path.split('/')[1]}`;
  const router = createMemoryRouter(
    [root, `${root}/:version`].map((route) => ({
      path: route,
      element: <LegalPage document={document} />,
    })),
    { initialEntries: [path] },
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

it.each([
  ['privacy', '/privacy', '隱私權政策', '我們蒐集的資料'],
  ['terms', '/terms', '服務條款', '運動安全'],
  ['location', '/location-notice', '定位資料說明', '什麼時候讀取'],
] as const)(
  'AC-CONS-01 不用登入就看得到 %s 的內容、版本與版本清單',
  async (document, path, title, section) => {
    renderPage(document, path);

    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: section })).toBeInTheDocument();
    expect(screen.getByText(`版本：${currentVersion(document)}`)).toBeInTheDocument();
    const versions = screen.getByRole('region', { name: '所有版本' });
    expect(within(versions).getByRole('link', { name: currentVersion(document) })).toHaveAttribute(
      'aria-current',
      'page',
    );
  },
);

it('AC-CONS-02 打開舊版標示「這是舊版」，可以回到目前版本', async () => {
  vi.mocked(loadLegalVersions).mockResolvedValueOnce([
    version('2027-03-01', '新增外部服務', '新版內容'),
    version('2027-01-01', '第一版', '舊版內容'),
  ]);
  const user = userEvent.setup();
  const router = renderPage('privacy', '/privacy');

  expect(await screen.findByText('新版內容')).toBeInTheDocument();
  expect(screen.queryByText('這是舊版')).not.toBeInTheDocument();
  expect(screen.getByText('新增外部服務')).toBeInTheDocument();

  await user.click(screen.getByRole('link', { name: '2027-01-01' }));
  expect(screen.getByText('舊版內容')).toBeInTheDocument();
  expect(screen.getByText('這是舊版')).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/privacy/2027-01-01');

  await user.click(screen.getByRole('link', { name: '看目前版本' }));
  expect(screen.getByText('新版內容')).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/privacy');
});

it('網址的版本不存在時回到目前版本', async () => {
  const router = renderPage('terms', '/terms/1999-01-01');
  expect(await screen.findByRole('heading', { name: '運動安全' })).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/terms');
});

it('NFR-COM-08 載入失敗時可以重試', async () => {
  vi.mocked(loadLegalVersions).mockRejectedValueOnce(new Error('offline'));
  const user = userEvent.setup();
  renderPage('terms', '/terms');

  await user.click(await screen.findByRole('button', { name: '重試' }));
  expect(await screen.findByRole('heading', { name: '運動安全' })).toBeInTheDocument();
});

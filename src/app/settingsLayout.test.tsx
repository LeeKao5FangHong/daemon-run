import { act, render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ProfilePage } from '@/features/user/components/profile/ProfilePage';
import { authService } from '@/lib/auth';
import { zhTW } from '@/locales/zh-TW';

import { AppLayout } from './AppLayout';
import { Providers } from './providers';

// 可切換寬窄的 matchMedia
let isDesktop = false;
const listeners = new Set<() => void>();
const original = window.matchMedia;

beforeEach(() => {
  // 登入後才會把 /profile 換成視窗
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
    id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
    email: 'ming@example.com',
    emailVerified: true,
    hasProfile: true,
    hasPassword: true,
    googleLinked: false,
  });
  window.matchMedia = vi.fn((query: string) => ({
    matches: query === '(min-width: 1024px)' && isDesktop,
    media: query,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  window.matchMedia = original;
  listeners.clear();
});

const resize = (desktop: boolean) =>
  act(async () => {
    isDesktop = desktop;
    listeners.forEach((listener) => listener());
  });

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: <p>首頁內容</p> },
          { path: '/profile', element: <ProfilePage /> },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  );
  return router;
}

const popup = () => screen.queryByRole('dialog', { name: zhTW.menu.settings });

describe('設定：電腦版是視窗，較窄時是頁面', () => {
  it('電腦版進 /profile 回首頁並開視窗', async () => {
    isDesktop = true;
    const router = renderAt('/profile?section=notify');

    expect(await screen.findByRole('dialog', { name: zhTW.menu.settings })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('設定頁拉寬變視窗，視窗縮窄變回頁面', async () => {
    isDesktop = false;
    const router = renderAt('/profile?section=notify');
    expect(popup()).not.toBeInTheDocument();

    await resize(true);
    // 確認已登入後才會換成視窗
    expect(await screen.findByRole('dialog', { name: zhTW.menu.settings })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');

    await resize(false);
    expect(popup()).not.toBeInTheDocument();
    expect(router.state.location.pathname + router.state.location.search).toBe(
      '/profile?section=notify',
    );
  });
});

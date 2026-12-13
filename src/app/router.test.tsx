import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';

import { userApi } from '@/features/user/api';
import { authService, type CurrentUser } from '@/lib/auth';
import { zhTW } from '@/locales/zh-TW';
import type { Profile } from '@/types/api/account';

import { Providers } from './providers';
import { routes } from './router';

// 第一次渲染要載入整個路由的頁面與背景，跑全部測試時常超過預設的 1 秒
const SLOW_RENDER_MS = 5000;
// 單一測試的上限要大於等待畫面的時間，不然等一次就超過預設的 5 秒
vi.setConfig({ testTimeout: 15_000 });

const USER: CurrentUser = {
  id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
  email: 'ming@example.com',
  emailVerified: true,
  hasProfile: true,
};

const PROFILE: Profile = {
  id: USER.id,
  email: USER.email,
  nickname: '阿明',
  gender: 'male',
  heightCm: 172,
  weightKg: 65,
  timezone: 'Asia/Taipei',
  unitSystem: 'metric',
  defaultActivityType: 'run',
  weeklyGoalCount: 3,
  deletionRequestedAt: null,
};

afterEach(() => {
  vi.restoreAllMocks();
});

function renderAt(path: string, user: CurrentUser | null) {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(user);
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  );
  return router;
}

it('AC-AUTH-18 未登入開啟 App 先看到歡迎畫面，按「開始」後可選新玩家或登入', async () => {
  const user = userEvent.setup();
  const router = renderAt('/', null);

  expect(
    await screen.findByRole(
      'heading',
      { name: zhTW.auth.welcome.title },
      { timeout: SLOW_RENDER_MS },
    ),
  ).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/welcome');

  await user.click(screen.getByRole('button', { name: '開始' }));
  await user.click(await screen.findByRole('button', { name: '新玩家' }));
  expect(router.state.location.pathname).toBe('/register');

  await router.navigate(-1);
  await user.click(await screen.findByRole('button', { name: '登入' }));
  expect(router.state.location.pathname).toBe('/login');
});

it('未登入開啟紀錄頁時導向登入頁', async () => {
  const router = renderAt('/history', null);

  expect(
    await screen.findByRole(
      'heading',
      { name: zhTW.auth.login.title },
      { timeout: SLOW_RENDER_MS },
    ),
  ).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/login');
});

it('FR-AUTH-13 已登入但還沒建立角色時導向建立角色', async () => {
  const router = renderAt('/', { ...USER, hasProfile: false });

  expect(
    await screen.findByRole(
      'heading',
      { name: zhTW.auth.profile.title },
      { timeout: SLOW_RENDER_MS },
    ),
  ).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/register/profile');
});

it('已登入時開啟註冊頁回到首頁', async () => {
  const router = renderAt('/register', USER);

  expect(
    await screen.findByRole(
      'link',
      { name: zhTW.home.links.overview },
      { timeout: SLOW_RENDER_MS },
    ),
  ).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/');
});

it('未登入可以開啟註冊與忘記密碼頁', async () => {
  renderAt('/forgot-password', null);

  expect(
    await screen.findByRole(
      'heading',
      { name: zhTW.auth.forgotPassword.title },
      { timeout: SLOW_RENDER_MS },
    ),
  ).toBeInTheDocument();
});

it('元件展示頁不需要登入', async () => {
  const router = renderAt('/components', null);

  expect(
    await screen.findByRole('heading', { name: '按鈕' }, { timeout: SLOW_RENDER_MS }),
  ).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/components');
});

it('登入後開啟個人資料頁，可以從其他設定進入偏好設定', async () => {
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
  const user = userEvent.setup();
  const router = renderAt('/profile', USER);

  expect(
    await screen.findByRole(
      'heading',
      { level: 1, name: zhTW.user.profile.title },
      { timeout: SLOW_RENDER_MS },
    ),
  ).toBeInTheDocument();
  await user.click(screen.getByRole('link', { name: zhTW.user.preferences.title }));

  expect(
    await screen.findByRole(
      'heading',
      { level: 1, name: zhTW.user.preferences.title },
      { timeout: SLOW_RENDER_MS },
    ),
  ).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/preferences');
});

it('未登入開啟偏好設定頁時導向登入頁', async () => {
  const router = renderAt('/preferences', null);

  expect(
    await screen.findByRole(
      'heading',
      { name: zhTW.auth.login.title },
      { timeout: SLOW_RENDER_MS },
    ),
  ).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/login');
});

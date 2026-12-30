import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { activityApi } from '@/features/history/api';
import { userApi, type Profile } from '@/features/user/api';
import { ApiError } from '@/lib/apiError';
import { authService, type CurrentUser } from '@/lib/auth';
import { zhTW } from '@/locales/zh-TW';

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
  hasPassword: true,
  googleLinked: false,
};

// 首頁要讀個人資料（暱稱、目標、時區）
const HOME_PROFILE = {
  nickname: '阿明',
  timezone: 'Asia/Taipei',
  dailyGoalMinutes: null,
  weeklyGoalCount: 1,
  pendingDailyGoal: null,
  pendingWeeklyGoal: null,
  isFirstDailyGoal: true,
  isFirstWeeklyGoal: true,
} as Profile;

afterEach(() => {
  vi.restoreAllMocks();
});

function renderAt(path: string, user: CurrentUser | null, initialEntries = [path]) {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(user);
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(HOME_PROFILE);
  const router = createMemoryRouter(routes, { initialEntries });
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
  const router = renderAt('/', {
    ...USER,
    hasProfile: false,
    hasPassword: true,
    googleLinked: false,
  });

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

describe('找不到頁面（404）', () => {
  it('網址不存在時顯示 404，登入前不會被導去別的頁面', async () => {
    const router = renderAt('/not-exist', null);

    expect(
      await screen.findByRole(
        'heading',
        { name: zhTW.notFound.title },
        { timeout: SLOW_RENDER_MS },
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(zhTW.notFound.description)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/not-exist');
  });

  it('登入後也看得到 404，按「回首頁」回到首頁', async () => {
    const click = userEvent.setup();
    const router = renderAt('/history/not/exist/at/all', USER);

    await screen.findByRole('heading', { name: zhTW.notFound.title }, { timeout: SLOW_RENDER_MS });
    await click.click(screen.getByRole('button', { name: zhTW.notFound.backHome }));
    expect(router.state.location.pathname).toBe('/');
  });
});

const OTHER_USER: CurrentUser = {
  ...USER,
  id: '0b7e4d52-3c1f-4f0a-8a66-9d2c5e7f1a34',
  email: 'mei@example.com',
};

async function findHeading(name: string) {
  return screen.findByRole('heading', { name }, { timeout: SLOW_RENDER_MS });
}

async function logout() {
  await userEvent.click(
    await screen.findByRole('button', { name: zhTW.nav.openMenu }, { timeout: SLOW_RENDER_MS }),
  );
  const menu = screen.getByRole('dialog', { name: zhTW.nav.menu });
  await userEvent.click(within(menu).getByRole('button', { name: zhTW.menu.logout }));
  const dialog = await screen.findByRole('dialog', { name: zhTW.auth.logout.confirmTitle });
  await userEvent.click(within(dialog).getByRole('button', { name: zhTW.auth.logout.label }));
}

// 在登入頁送出表單
async function signIn(user: CurrentUser) {
  vi.spyOn(authService, 'login').mockResolvedValue(user);
  await userEvent.type(await screen.findByLabelText('信箱'), user.email);
  await userEvent.type(screen.getByLabelText('密碼'), 'abcd1234');
  await userEvent.click(screen.getByRole('button', { name: '登入' }));
}

function renderSignedIn(path: string) {
  vi.spyOn(authService, 'logout').mockResolvedValue();
  // 上一頁也是要登入才能看的頁面
  return renderAt(path, USER, ['/trends', path]);
}

// 用真的路由與 AuthGuard：登出後的導向是兩邊一起決定的，只測 LogoutDialog 看不出來
describe('登出後回到歡迎畫面', () => {
  it.each(['/', '/history', '/badges', '/profile'])(
    'AC-AUTH-10 從 %s 登出後回到歡迎畫面，按上一頁也看不到紀錄',
    async (path) => {
      const router = renderSignedIn(path);
      await logout();

      expect(await findHeading(zhTW.auth.welcome.title)).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/welcome');
      expect(router.state.location.state).toBeNull();

      await act(() => router.navigate(-1));

      await waitFor(() => expect(router.state.location.pathname).toBe('/welcome'));
      expect(await findHeading(zhTW.auth.welcome.title)).toBeInTheDocument();
      expect(router.state.location.state).toBeNull();
      expect(screen.queryByRole('button', { name: zhTW.nav.openMenu })).not.toBeInTheDocument();
    },
  );

  it('AC-AUTH-10 登出後換另一個帳號登入進到首頁，不會回到前一個人的頁面', async () => {
    const router = renderSignedIn('/history');
    await logout();
    await userEvent.click(await screen.findByRole('button', { name: '開始' }));
    await userEvent.click(await screen.findByRole('button', { name: '登入' }));
    await signIn(OTHER_USER);

    expect(
      await screen.findByRole(
        'link',
        { name: zhTW.home.links.overview },
        { timeout: SLOW_RENDER_MS },
      ),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('AC-ACC-02 登出後再登入，之後登入失效仍導到登入頁並記住原頁面', async () => {
    const router = renderSignedIn('/history');
    await logout();
    await userEvent.click(await screen.findByRole('button', { name: '開始' }));
    await userEvent.click(await screen.findByRole('button', { name: '登入' }));
    await signIn(OTHER_USER);
    await screen.findByRole(
      'link',
      { name: zhTW.home.links.overview },
      { timeout: SLOW_RENDER_MS },
    );

    // 其他裝置改了密碼，這個裝置下次讀紀錄時回未登入
    vi.spyOn(activityApi, 'getActivities').mockRejectedValue(new ApiError(401, 'unauthorized'));
    await act(() => router.navigate('/history'));

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'), {
      timeout: SLOW_RENDER_MS,
    });
    expect(router.state.location.state).toMatchObject({ from: { pathname: '/history' } });
  });
});

function setDesktop(isDesktop: boolean) {
  window.matchMedia = vi.fn((query: string) => ({
    matches: isDesktop && query === '(min-width: 1024px)',
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}

// 這兩個網址是「回首頁並開視窗」，未登入時也要和其他頁面一樣先登入（auth.md「開啟 App」第 3 點）
describe('直接開會開視窗的網址', () => {
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
  });

  it.each([
    { path: '/mood-calendar', isDesktop: false, dialog: zhTW.menu.mood },
    { path: '/mood-calendar', isDesktop: true, dialog: zhTW.menu.mood },
    { path: '/profile', isDesktop: true, dialog: zhTW.menu.settings },
  ])(
    'FR-AUTH-14 未登入開 $path 先到登入頁，登入後開啟視窗（電腦版：$isDesktop）',
    async ({ path, isDesktop, dialog }) => {
      setDesktop(isDesktop);
      const router = renderAt(path, null);

      expect(await findHeading(zhTW.auth.login.title)).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/login');
      expect(router.state.location.state).toMatchObject({ from: { pathname: path } });

      await signIn(USER);

      expect(
        await screen.findByRole('dialog', { name: dialog }, { timeout: SLOW_RENDER_MS }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/');
    },
  );

  it.each([
    { path: '/mood-calendar', dialog: zhTW.menu.mood },
    { path: '/profile', dialog: zhTW.menu.settings },
  ])('已登入時在電腦版開 $path 直接回首頁並開啟視窗', async ({ path, dialog }) => {
    setDesktop(true);
    const router = renderAt(path, USER);

    expect(
      await screen.findByRole('dialog', { name: dialog }, { timeout: SLOW_RENDER_MS }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });
});

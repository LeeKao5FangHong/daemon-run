import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { HistoryPage } from '@/features/history';
import { HomePage } from './home/HomePage';
import { CreateRecordPage } from '@/features/record';
import { activityApi } from '@/features/history/api';
import { isTourDemoOn } from '@/features/history';
import { resetSampleCharacter } from '@/features/character/api.sample';
import { userApi } from '@/features/user/api';
import { ProfilePage } from '@/features/user';
import {
  setTour,
  setTourAutoStart,
  setHomeSettled,
  clearSeenTours,
  markWorkoutDone,
  markTourSeen,
  hasDoneWorkout,
} from '@/lib/tourStore';
import { zhTW } from '@/locales/zh-TW';
import { TEST_PROFILE } from '@/test/profileFixture';

import { ActivityDetailRoute } from './ActivityDetailRoute';
import { AppLayout } from './AppLayout';
import { HistoryShell } from './HistoryShell';

// 首頁的守門元件直接引用 hooks/useAuth，所以模擬這個檔案
vi.mock('@/features/user/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'u1', hasProfile: true, hasPassword: true, googleLinked: false },
    status: 'signedIn',
  }),
}));

const { tour } = zhTW;
// 整套測試一起跑時，換頁和載入比較慢
const SLOW = { timeout: 10000 };
const HOME_STEPS = [tour.trends, tour.badges, tour.notifications, tour.character, tour.shop];
const DETAIL_STEPS = [
  tour.openRecord,
  tour.detail,
  tour.detailActions,
  tour.hide,
  tour.unhide,
  tour.detailMenu,
  tour.editEntry,
  tour.editPanel,
  tour.detailBack,
];
const FORM_STEPS = [
  tour.recordRequired,
  tour.recordTitle,
  tour.recordType,
  tour.recordStart,
  tour.recordEnd,
  tour.recordDistance,
  tour.recordSource,
  tour.recordMore,
  tour.recordOptional,
  tour.recordAuto,
  tour.recordBack,
];
const DELETE_STEPS = [tour.pick, tour.remove, tour.confirm];
const RESTORE_STEPS = [tour.restoreSelect, tour.restorePick, tour.restore, tour.restored];

// 首頁本身只有目標設定的導覽需要
function renderHome(home: React.ReactNode = null) {
  const router = createMemoryRouter(
    [
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: home },
          { path: '/components', element: null },
          {
            element: <HistoryShell />,
            children: [
              { path: '/history', element: null },
              { path: '/history/:activityId', element: <ActivityDetailRoute /> },
              { path: '/record/new', element: <CreateRecordPage /> },
            ],
          },
          { path: '/profile', element: <ProfilePage /> },
          { path: '/workout/live/:activityType', element: null },
          { path: '/history/deleted', element: <HistoryPage isDeletedView /> },
        ],
      },
    ],
    { initialEntries: ['/'] },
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

// 「編修紀錄」面板和那一步的說明卡同名，認有步數的那一個
const step = (title: string) =>
  waitFor(() => {
    const found = screen
      .getAllByRole('dialog', { name: title })
      .find((dialog) => /\d+ \/ \d+/.test(dialog.textContent ?? ''));
    expect(found).toBeDefined();
    return found!;
  }, SLOW);

async function next(text: { title: string; action: string }) {
  const dialog = await step(text.title);
  // 說明卡還沒量好位置時是透明的，這時按鈕不接受按下
  await waitFor(() => expect(dialog.querySelector('.opacity-0')).toBeNull(), SLOW);
  await userEvent.click(within(dialog).getByRole('button', { name: text.action }));
}

async function openTestMenu(option: string) {
  // 手機版是左上角的圓鈕，桌機版是捷徑裡的按鈕，名稱相同
  await userEvent.click(await screen.findByRole('button', { name: zhTW.badge.testEarned }, SLOW));
  await userEvent.click(screen.getByRole('button', { name: option }));
}

const stepGone = (title: string) =>
  expect(screen.queryByRole('dialog', { name: title })).not.toBeInTheDocument();

async function finishHomeTour() {
  await next(tour.welcome);
  await next(tour.records);
  for (const text of HOME_STEPS) await next(text);
}

async function walkToSelect() {
  await next(tour.list);
  for (const text of DETAIL_STEPS) await next(text);
  await next(tour.create);
  for (const text of FORM_STEPS) await next(text);
}

beforeEach(() => {
  setTourAutoStart(true);
  // 這裡沒有真的首頁，視為獎勵視窗已處理完
  setHomeSettled(true);
  // 首頁要讀個人資料才會顯示；個別測試可再換掉
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(TEST_PROFILE);
  // jsdom 沒有版面，量到的大小都是 0，導覽會找不到目標
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(10, 10, 100, 40),
  );
});

afterEach(() => {
  setTour(null);
  setHomeSettled(false);
  setTourAutoStart(false);
  clearSeenTours();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('逐步導覽', () => {
  it(
    '手機版：第一次到首頁播首頁段，進運動紀錄接著播那一段，之後不再播',
    { timeout: 60000 },
    async () => {
      const router = renderHome();
      expect(await step(tour.welcome.title)).toHaveTextContent('1 / 7');
      await finishHomeTour();
      stepGone(tour.shop.title);
      await router.navigate('/history');
      expect(await step(tour.list.title)).toHaveTextContent('1 / 33');
      expect(router.state.location.pathname).toBe('/history');

      await walkToSelect();
      await next(tour.select);
      for (const text of DELETE_STEPS) await next(text);
      // 選單步驟沒有說明卡按鈕，只有亮起的選單鈕能按
      const menuStep = await step(tour.menu.title);
      await waitFor(() =>
        expect(within(menuStep).queryByRole('button', { name: tour.skip })).not.toBeInTheDocument(),
      );
      await userEvent.keyboard('{Escape}');
      expect(menuStep).toHaveTextContent('27 / 33');
      await next(tour.menu);
      await next(tour.menuNav);
      await next(tour.deleted);
      for (const text of RESTORE_STEPS) await next(text);
      // 有紀錄的使用者也一樣：導覽只動範例紀錄，不碰真正的紀錄
      expect(activityApi.setHidden).not.toHaveBeenCalled();
      expect(activityApi.deleteActivities).not.toHaveBeenCalled();
      expect(activityApi.restoreActivities).not.toHaveBeenCalled();
      expect(router.state.location.pathname).toBe('/history/deleted');
      stepGone(tour.restored.title);

      await router.navigate('/history');
      await router.navigate('/');
      await screen.findByRole('button', { name: zhTW.badge.testEarned }, SLOW);
      stepGone(tour.welcome.title);
    },
  );

  it('桌機版最後直接指「最近刪除」按鈕', { timeout: 60000 }, async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(min-width: 1024px)',
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    const router = renderHome();
    await finishHomeTour();
    await router.navigate('/history');
    await walkToSelect();
    await next(tour.select);
    for (const text of DELETE_STEPS) await next(text);
    expect(await step(tour.deleted.title)).toHaveTextContent('27 / 31');
    await next(tour.deleted);
    for (const text of RESTORE_STEPS) await next(text);
    stepGone(tour.restored.title);
  });

  it('沒有任何紀錄的使用者也能走完整個導覽，結束後移除範例紀錄', { timeout: 60000 }, async () => {
    vi.spyOn(activityApi, 'getActivities').mockResolvedValue({ items: [], nextCursor: null });
    const router = renderHome();
    await router.navigate('/history');
    expect(await step(tour.list.title)).toHaveTextContent('1 / 33');
    await next(tour.list);
    expect(isTourDemoOn()).toBe(true);
    for (const text of DETAIL_STEPS) await next(text);
    await next(tour.create);
    for (const text of FORM_STEPS) await next(text);
    await next(tour.select);
    for (const text of DELETE_STEPS) await next(text);
    await next(tour.menu);
    await next(tour.menuNav);
    await next(tour.deleted);
    for (const text of RESTORE_STEPS) await next(text);
    stepGone(tour.restored.title);
    await waitFor(() => expect(isTourDemoOn()).toBe(false));
  });

  it('範例紀錄在導覽中途略過時也會移除', { timeout: 20000 }, async () => {
    vi.spyOn(activityApi, 'getActivities').mockResolvedValue({ items: [], nextCursor: null });
    const router = renderHome();
    await router.navigate('/history');
    await next(tour.list);
    await next(tour.openRecord);
    const dialog = await step(tour.detail.title);
    expect(isTourDemoOn()).toBe(true);
    await waitFor(() => expect(dialog.querySelector('.opacity-0')).toBeNull(), SLOW);
    await userEvent.click(within(dialog).getByRole('button', { name: tour.skip }));
    await waitFor(() => expect(isTourDemoOn()).toBe(false));
  });

  it('做完第一次運動後回首頁播目標設定', { timeout: 60000 }, async () => {
    vi.spyOn(userApi, 'getProfile').mockResolvedValue({
      id: 'u1',
      email: 'ming@example.com',
      nickname: '阿明',
      gender: 'male',
      heightCm: 172,
      weightKg: 70,
      timezone: 'Asia/Taipei',
      unitSystem: 'metric',
      defaultActivityType: 'run',
      dailyGoalMinutes: 30,
      weeklyGoalCount: 1,
      pendingDailyGoal: null,
      pendingWeeklyGoal: null,
      isFirstDailyGoal: false,
      isFirstWeeklyGoal: true,
      deletionRequestedAt: null,
    });
    markTourSeen('u1', 'home');
    markWorkoutDone('u1');
    const router = renderHome(<HomePage />);

    expect(await step(tour.goalEnter.title)).toHaveTextContent('1 / 4');
    await next(tour.goalEnter);
    await next(tour.goalSettings);
    expect(router.state.location.pathname).toBe('/profile');
    const daily = await step(tour.goalDaily.title);
    expect(within(daily).getByText(tour.goalDaily.emphasis)).toHaveClass('text-error');
    for (const words of tour.goalDaily.strong) {
      expect(within(daily).getByText(words)).toHaveClass('font-bold');
    }
    await next(tour.goalDaily);
    await next(tour.goalWeekly);
    stepGone(tour.goalWeekly.title);
  });

  it.each([
    ['GPS 紀錄存檔', '/record/new', { gpsResult: {} }],
    ['只計時紀錄存檔', '/record/new', { createdId: 'sample-1' }],
    ['計時頁直接結算', '/workout/live/run', { result: {} }],
  ])('%s後回首頁播目標設定', { timeout: 20000 }, async (_name, path, state) => {
    markTourSeen('u1', 'home');
    const router = renderHome();
    await router.navigate(path, { state });
    await waitFor(() => expect(hasDoneWorkout('u1')).toBe(true));
    await router.navigate('/');
    expect(await step(tour.goalEnter.title)).toBeInTheDocument();
  });

  it('略過後不再播；「清除導覽紀錄」後下次進首頁再播', { timeout: 20000 }, async () => {
    const router = renderHome();
    const dialog = await step(tour.welcome.title);
    await userEvent.click(within(dialog).getByRole('button', { name: tour.skip }));
    stepGone(tour.welcome.title);

    await openTestMenu(zhTW.home.testDialog.clearTours);
    stepGone(tour.welcome.title);
    await router.navigate('/components');
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: zhTW.badge.testEarned })).toBeNull(),
    );
    await router.navigate('/');
    expect(await step(tour.welcome.title)).toBeInTheDocument();
  });

  it(
    '第一次運動就達成目標：先跳獎勵視窗，按掉之後才接目標設定導覽',
    { timeout: 30000 },
    async () => {
      vi.spyOn(userApi, 'getProfile').mockResolvedValue({
        id: 'u1',
        email: 'ming@example.com',
        nickname: '阿明',
        gender: 'male',
        heightCm: 172,
        weightKg: 70,
        timezone: 'Asia/Taipei',
        unitSystem: 'metric',
        defaultActivityType: 'run',
        dailyGoalMinutes: 30,
        weeklyGoalCount: 1,
        pendingDailyGoal: null,
        pendingWeeklyGoal: null,
        isFirstDailyGoal: false,
        isFirstWeeklyGoal: true,
        deletionRequestedAt: null,
      });
      resetSampleCharacter();
      markTourSeen('u1', 'home');
      markWorkoutDone('u1');
      // 首頁開始時還沒處理完獎勵視窗（真的首頁會在處理完後才設為 true）
      setHomeSettled(false);
      // AppLayout 自己會畫首頁（用預設的讀取），所以改讓「本週紀錄」讀到一筆今天 40 分鐘的紀錄
      const started = Date.now();
      vi.spyOn(activityApi, 'getActivities').mockResolvedValue({
        items: [
          {
            id: 'today-1',
            type: 'run',
            startedAt: started,
            endedAt: started + 40 * 60_000,
            distanceM: 4000,
            avgSpeedMps: 1.6,
            kcal: 300,
            isHidden: false,
            title: '晨跑',
            mood: null,
            movingSec: 40 * 60,
            localDate: new Date(started + 8 * 3_600_000).toISOString().slice(0, 10),
          },
        ],
        nextCursor: null,
      });
      renderHome(<HomePage />);

      const reward = await screen.findByRole(
        'dialog',
        { name: zhTW.shop.dailyReward.title },
        { timeout: 8000 },
      );
      expect(screen.queryByText(tour.goalEnter.title)).not.toBeInTheDocument();
      await userEvent.click(
        within(reward).getByRole('button', { name: zhTW.shop.dailyReward.confirm }),
      );
      expect(await step(tour.goalEnter.title)).toBeInTheDocument();
    },
  );

  it('「清除導覽紀錄」連做過運動的紀錄一起清掉', { timeout: 20000 }, async () => {
    markTourSeen('u1', 'home');
    markWorkoutDone('u1');
    markTourSeen('u1', 'goal');
    renderHome();
    await openTestMenu(zhTW.home.testDialog.clearTours);

    expect(hasDoneWorkout('u1')).toBe(false);
  });

  it('「導覽測試」可以重播', { timeout: 20000 }, async () => {
    renderHome();
    const dialog = await step(tour.welcome.title);
    await userEvent.click(within(dialog).getByRole('button', { name: tour.skip }));
    await openTestMenu(zhTW.home.testDialog.tour);
    expect(await step(tour.welcome.title)).toBeInTheDocument();
  });

  it('中途離開目前頁面就結束', async () => {
    const router = renderHome();
    await step(tour.welcome.title);
    await router.navigate('/components');

    await waitFor(() => stepGone(tour.welcome.title));
  });
});

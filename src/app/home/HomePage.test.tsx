import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { activityKeys } from '@/features/history';
import {
  grantBadges,
  markBadgesSeen,
  resetNewBadges,
  useNewBadges,
} from '@/features/badge/newBadgeStore';
import { shopApi } from '@/features/character/api';
import { resetSampleCharacter } from '@/features/character/api.sample';
import type { CoinGrant } from '@/features/character/types';
import { userApi, type Profile } from '@/features/user/api';
import { ToastHost } from '@/components/ToastHost';
import { zhTW } from '@/locales/zh-TW';

import { HomePage } from './HomePage';
import type { HomeData } from './api';

const copy = { ...zhTW.home, dailyRewardTitle: zhTW.shop.dailyReward.title };

function data(overrides: Partial<HomeData> = {}): HomeData {
  const now = Date.now();
  return {
    nickname: '小跑',
    dailyGoal: { type: 'minutes', target: 30 },
    activities: [{ startedAt: now, movingSec: 21 * 60, distanceM: 2000, kcal: 100 }],
    ...overrides,
  };
}

function newClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function renderPage(load: () => Promise<HomeData>, hasToast = false, client = newClient()) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <HomePage load={load} />
        {hasToast && <ToastHost />}
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function Where() {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{pathname + search}</p>;
}

// 顯示目前記著的測試徽章數
function GrantedProbe() {
  const { grantedAt } = useNewBadges();
  return <p data-testid="granted">{Object.keys(grantedAt).length}</p>;
}

const dailyCard = () => screen.getByText(copy.dailyTitle).closest('section') as HTMLElement;

const href = (name: string | RegExp) => screen.getByRole('link', { name }).getAttribute('href');

describe('首頁（#68）', () => {
  it('新增、編修或刪除紀錄後（紀錄資料失效），今日運動目標跟著更新', async () => {
    const now = Date.now();
    const record = (minutes: number) => ({
      startedAt: now,
      movingSec: minutes * 60,
      distanceM: 1000,
      kcal: 50,
    });
    const load = vi
      .fn<() => Promise<HomeData>>()
      .mockResolvedValueOnce(data({ activities: [record(10)] }))
      .mockResolvedValue(data({ activities: [record(10), record(20)] }));
    const client = newClient();
    renderPage(load, false, client);
    expect(await screen.findByText(/^10 \/ 30/)).toBeInTheDocument();

    await act(() => client.invalidateQueries({ queryKey: activityKeys.all }));

    expect(await screen.findByText(/30 \/ 30/)).toBeInTheDocument();
    expect(load).toHaveBeenCalledTimes(2);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    resetNewBadges();
    localStorage.removeItem('daemon-run:weekly-goal:v1:u1');
    cleanup();
  });

  it('按首頁的「測試」看完獲得動畫後，徽章捷徑標示有新徽章', async () => {
    renderPage(() => Promise.resolve(data()));
    const test = await screen.findByRole('button', { name: zhTW.badge.testEarned });
    const wait = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 1300)));
    // 範例徽章載入後才按得出動畫
    await waitFor(() => {
      fireEvent.click(test);
      fireEvent.click(screen.getByRole('button', { name: zhTW.home.testDialog.badge }));
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    // 開場的「獲得新徽章！」播完 2 秒才開始播徽章
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 2000)));
    await wait();
    fireEvent.click(screen.getByRole('button', { name: zhTW.badge.earnedOverlay.skipToLast }));
    await wait();
    fireEvent.click(screen.getByRole('button', { name: zhTW.badge.earnedOverlay.close }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: new RegExp(zhTW.badge.hasNewBadge) }),
    ).toBeInTheDocument();
  }, 10000);

  it('「測試」的選擇視窗有關閉鈕，按了就關掉', async () => {
    renderPage(() => Promise.resolve(data()));
    fireEvent.click(await screen.findByRole('button', { name: zhTW.badge.testEarned }));
    fireEvent.click(screen.getByRole('button', { name: zhTW.home.testDialog.close }));
    expect(screen.queryByRole('button', { name: zhTW.home.testDialog.badge })).toBeNull();
  });

  it('按「測試」選「清除已有徽章」，測試取得的徽章清空，捷徑不再標示新徽章', async () => {
    grantBadges(['christmas-2026']);
    renderPage(() => Promise.resolve(data()), true);
    render(<GrantedProbe />);
    expect(screen.getByTestId('granted')).toHaveTextContent('1');
    fireEvent.click(await screen.findByRole('button', { name: zhTW.badge.testEarned }));
    fireEvent.click(screen.getByRole('button', { name: zhTW.home.testDialog.clearBadges }));

    expect(await screen.findByText(zhTW.home.testDialog.badgesCleared)).toBeInTheDocument();
    expect(screen.getByTestId('granted')).toHaveTextContent('0');
  });

  it('電腦版按「設定」在首頁開視窗，內容同設定頁，可以關掉', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('min-width'),
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    renderPage(() => Promise.resolve(data()));

    fireEvent.click(await screen.findByRole('button', { name: copy.links.settings }));

    const dialog = screen.getByRole('dialog', { name: zhTW.menu.settings });
    expect(dialog).toContainElement(screen.getByRole('button', { name: zhTW.user.profile.title }));
    expect(dialog).toContainElement(screen.getByRole('button', { name: zhTW.notify.settings }));

    fireEvent.click(screen.getByRole('button', { name: zhTW.menu.closeSettings }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('設定視窗點外面的空白處會關閉，點視窗裡面不會', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('min-width'),
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    renderPage(() => Promise.resolve(data()));
    fireEvent.click(await screen.findByRole('button', { name: copy.links.settings }));
    const dialog = screen.getByRole('dialog', { name: zhTW.menu.settings });
    // 測試環境沒有版面，視窗範圍是 0，座標 (10, 10) 就在視窗外
    fireEvent.click(within(dialog).getByRole('button', { name: zhTW.user.profile.title }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(dialog, { clientX: 10, clientY: 10 });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('電腦版按今日運動目標開設定視窗，並展開「設定目標」', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('min-width'),
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    renderPage(() => Promise.resolve(data()));

    fireEvent.click(await screen.findByRole('button', { name: copy.dailyEdit }));

    const dialog = screen.getByRole('dialog', { name: zhTW.menu.settings });
    expect(
      within(dialog).getByRole('button', { name: zhTW.user.goal.title, expanded: true }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: zhTW.user.profile.title, expanded: false }),
    ).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it('較窄的畫面按今日運動目標進設定頁，並指定「設定目標」', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <HomePage load={() => Promise.resolve(data())} />
          <Where />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: copy.dailyEdit }));

    expect(screen.getByTestId('where')).toHaveTextContent('/profile?section=goal');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('按「本週運動進度」在首頁上開運動心情日曆', async () => {
    renderPage(() => Promise.resolve(data()));

    fireEvent.click(await screen.findByRole('link', { name: new RegExp(copy.weekTitleUnset) }));

    expect(screen.getByRole('dialog', { name: zhTW.menu.mood })).toBeInTheDocument();
  });

  it('有還沒看過的徽章時，徽章捷徑上色並帶 NEW', async () => {
    grantBadges(['run-first']);
    renderPage(() => Promise.resolve(data()));

    const link = await screen.findByRole('link', { name: new RegExp(zhTW.badge.hasNewBadge) });
    expect(link).toHaveAttribute('href', '/badges');
    // 紅底白色「!」圖樣
    expect(link.querySelector('circle[fill="#ff7a7a"]')).not.toBeNull();
    expect(link.querySelector('circle')).toHaveAttribute('fill', 'var(--color-yellow)');

    act(() => markBadgesSeen());
    expect(link.querySelector('circle[fill="#ff7a7a"]')).toBeNull();
    expect(link.querySelector('circle')).toHaveAttribute('fill', 'none');
  });

  it('顯示暱稱、今日 21 / 30 分鐘與 70%', async () => {
    vi.spyOn(userApi, 'getProfile').mockResolvedValue({
      id: 'u1',
      nickname: '小跑',
      dailyGoalMinutes: 30,
    } as Profile);
    localStorage.setItem('daemon-run:weekly-goal:v1:u1', '5');
    renderPage(() => Promise.resolve(data()));
    expect(await screen.findByRole('heading', { name: /嗨，小跑/ })).toBeInTheDocument();
    expect(screen.getByText('21 / 30 分鐘')).toBeInTheDocument();
    expect(screen.getByText('70%')).toBeInTheDocument();
    expect(screen.getByText('0 / 5 次')).toBeInTheDocument();
  });

  it.each([
    ['distance', 5, '2 / 5 km'],
    ['calories', 300, '100 / 300 大卡'],
  ] as const)('每日目標為 %s 時顯示對應的數值與單位', async (type, target, text) => {
    renderPage(() => Promise.resolve(data({ dailyGoal: { type, target } })));
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it('今日目標達成後，百分比最多 100%，完成量後面加「已達成」', async () => {
    const now = Date.now();
    renderPage(() =>
      Promise.resolve(
        data({ activities: [{ startedAt: now, movingSec: 45 * 60, distanceM: 4000, kcal: 300 }] }),
      ),
    );

    // 達標後寫「已達成 累積 / 目標 單位」
    expect(await screen.findByText('已達成 45 / 30 分鐘')).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(screen.queryByText('150%')).not.toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: copy.dailyTitle })).toHaveValue(100);
  });

  it('沒設定每日目標時，標題改「今日運動時數」，只顯示今日時數（靠右），沒有目標、百分比與進度條', async () => {
    vi.spyOn(userApi, 'getProfile').mockResolvedValue({
      nickname: '阿明',
      dailyGoalMinutes: null,
    } as Profile);
    renderPage(() => Promise.resolve(data()));

    expect(await screen.findByText(copy.dailyTitleUnset)).toBeInTheDocument();
    expect(screen.getByText('21 分鐘')).toBeInTheDocument();
    expect(screen.getByText('21 分鐘')).toHaveClass('text-right');
    expect(
      screen.queryByRole('progressbar', { name: copy.dailyTitleUnset }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(copy.dailyTitle)).not.toBeInTheDocument();
    expect(screen.queryByText(/%/)).not.toBeInTheDocument();
  });

  it('設定裡有每日運動分鐘數時，今日目標改用它', async () => {
    vi.spyOn(userApi, 'getProfile').mockResolvedValue({
      nickname: '小跑',
      dailyGoalMinutes: 60,
    } as Profile);
    renderPage(() => Promise.resolve(data()));
    expect(await screen.findByText('21 / 60 分鐘')).toBeInTheDocument();
    expect(screen.getByText('35%')).toBeInTheDocument();
  });

  it('達成日有心情顯示心情，沒有心情顯示打勾', async () => {
    const done = { movingSec: 40 * 60, distanceM: 4000, kcal: 300 };
    renderPage(() =>
      Promise.resolve(data({ activities: [{ ...done, startedAt: Date.now(), mood: 'happy' }] })),
    );
    expect(await screen.findByText(copy.mood.happy)).toBeInTheDocument();
    expect(screen.queryByText(copy.achieved)).not.toBeInTheDocument();
  });

  it('沒有心情的達成日顯示打勾', async () => {
    const done = { startedAt: Date.now(), movingSec: 40 * 60, distanceM: 4000, kcal: 300 };
    renderPage(() => Promise.resolve(data({ activities: [done] })));
    expect(await screen.findByText(copy.achieved)).toBeInTheDocument();
  });

  it('按鈕與本週進度連到對應頁面', async () => {
    vi.spyOn(userApi, 'getProfile').mockResolvedValue({ nickname: '小跑' } as Profile);
    renderPage(() => Promise.resolve(data()));
    await screen.findByRole('heading', { name: /嗨，小跑/ });
    expect(href(new RegExp(copy.weekTitleUnset))).toBe('/mood-calendar');
    expect(href(copy.start)).toBe('/workout/gps');
    // 開始運動只給手機與平板：電腦版（lg 以上）不顯示
    expect(screen.getByRole('link', { name: new RegExp(copy.start) })).toHaveClass('lg:hidden');
    expect(href(copy.links.records)).toBe('/history');
    expect(href(copy.links.overview)).toBe('/trends');
    expect(href(copy.links.badges)).toBe('/badges');
    // 手機版這一格是好友（通知只在電腦版）
    expect(href(zhTW.menu.friends)).toBe('/friends');
    // 手機版沒有設定捷徑，原本的位置是「我的角色」，最後一格是「商店」
    expect(href(zhTW.character.homeButton)).toBe('/character');
    expect(href(zhTW.shop.title)).toBe('/shop');
    expect(screen.queryByRole('link', { name: copy.links.settings })).toBeNull();
  });

  const DONE = { movingSec: 40 * 60, distanceM: 4000, kcal: 300 };
  const weekCard = () => screen.getByRole('link', { name: /本週運動/ });
  const profileWith = (dailyGoalMinutes: number | null) =>
    vi
      .spyOn(userApi, 'getProfile')
      .mockResolvedValue({ id: 'u1', nickname: '小跑', dailyGoalMinutes } as Profile);

  it('沒設置每週次數：標題「本週運動天數」、七個圈，右上顯示運動幾日', async () => {
    profileWith(30);
    renderPage(() => Promise.resolve(data({ activities: [{ ...DONE, startedAt: Date.now() }] })));
    await screen.findByRole('heading', { name: /嗨，小跑/ });
    expect(weekCard()).toHaveTextContent(copy.weekTitleUnset);
    expect(weekCard()).toHaveTextContent(copy.weekDays(1));
    expect(within(weekCard()).getAllByRole('listitem')).toHaveLength(7);
  });

  it('有設置每週次數：圈數為目標次數，右上顯示達成／目標；今日未達每日目標不算', async () => {
    profileWith(30);
    localStorage.setItem('daemon-run:weekly-goal:v1:u1', '3');
    renderPage(() => Promise.resolve(data()));
    expect(await screen.findByText('0 / 3 次')).toBeInTheDocument();
    expect(weekCard()).toHaveTextContent(copy.weekTitle);
    expect(within(weekCard()).getAllByRole('listitem')).toHaveLength(3);
    expect(screen.queryByText(copy.achieved)).not.toBeInTheDocument();
    expect(screen.queryByText(copy.weekDone)).not.toBeInTheDocument();
  });

  it('達到每週目標次數時，次數左方顯示「已完成」', async () => {
    profileWith(30);
    localStorage.setItem('daemon-run:weekly-goal:v1:u1', '1');
    renderPage(() => Promise.resolve(data({ activities: [{ ...DONE, startedAt: Date.now() }] })));
    expect(await screen.findByText('1 / 1 次')).toBeInTheDocument();
    expect(within(weekCard()).getByText(copy.weekDone)).toBeInTheDocument();
  });

  it('本週達標也不標示「已領取」：規格沒有每週獎勵（coins.md 只有運動獎勵與目標獎勵）', async () => {
    profileWith(30);
    resetSampleCharacter();
    localStorage.setItem('daemon-run:weekly-goal:v1:u1', '1');
    const claim = vi.spyOn(shopApi, 'claimWeeklyReward');
    renderPage(() => Promise.resolve(data({ activities: [{ ...DONE, startedAt: Date.now() }] })));
    expect(await screen.findByText('1 / 1 次')).toBeInTheDocument();
    // 等每週獎勵的流程跑完再看
    await waitFor(() => expect(claim).toHaveBeenCalled());
    await act(() => Promise.resolve());

    expect(within(weekCard()).getByText(copy.weekDone)).toBeInTheDocument();
    expect(within(weekCard()).queryByText(copy.rewardClaimed)).not.toBeInTheDocument();
  });

  it('沒設定每日目標時，即使有每週次數也維持未設置，有紀錄的日子就算', async () => {
    profileWith(null);
    localStorage.setItem('daemon-run:weekly-goal:v1:u1', '3');
    renderPage(() => Promise.resolve(data()));
    expect(await screen.findByText(copy.dailyTitleUnset)).toBeInTheDocument();
    expect(weekCard()).toHaveTextContent(copy.weekTitleUnset);
    expect(weekCard()).toHaveTextContent(copy.weekDays(1));
    expect(within(weekCard()).getAllByRole('listitem')).toHaveLength(7);
  });

  it('達成每日運動目標跳出「每日任務完成！」，一個按鈕收下，同一天只跳一次', async () => {
    profileWith(30);
    resetSampleCharacter();
    const load = () => Promise.resolve(data({ activities: [{ ...DONE, startedAt: Date.now() }] }));
    const first = renderPage(load, true);
    const dialog = await screen.findByRole('dialog', { name: copy.dailyRewardTitle });
    expect(dialog).toHaveTextContent('已獲得5 荷包蛋！');
    expect(within(dialog).getAllByRole('button')).toHaveLength(1);
    await userEvent.click(within(dialog).getByRole('button', { name: '開心收下' }));
    // 收下後跳小提示
    expect(await screen.findByText('已收下 5 荷包蛋')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    first.unmount();

    // 同一天重進首頁不再跳出
    renderPage(load);
    await screen.findByText('今日運動目標');
    expect(screen.queryByRole('dialog', { name: copy.dailyRewardTitle })).not.toBeInTheDocument();
  });

  it('已領取每日運動獎勵：剛領到與之前就領過，卡片都標示「已領取」；沒達標不標示', async () => {
    profileWith(30);
    resetSampleCharacter();
    const done = () => Promise.resolve(data({ activities: [{ ...DONE, startedAt: Date.now() }] }));
    const first = renderPage(done, true);
    await userEvent.click(
      await screen.findByRole('button', { name: '開心收下' }, { timeout: 4000 }),
    );
    expect(await within(dailyCard()).findByText(copy.rewardClaimed)).toBeInTheDocument();
    first.unmount();

    // 同一天重進首頁：不跳視窗，但仍標示已領取
    renderPage(done);
    await screen.findByText(copy.dailyTitle);
    expect(await within(dailyCard()).findByText(copy.rewardClaimed)).toBeInTheDocument();
    cleanup();

    // 還沒達標：不標示
    resetSampleCharacter();
    renderPage(() => Promise.resolve(data({ activities: [] })));
    await screen.findByText(copy.dailyTitle);
    expect(within(dailyCard()).queryByText(copy.rewardClaimed)).not.toBeInTheDocument();
  });

  // 接後端時首頁不發每日獎勵（目標獎勵在新增紀錄時發放），「已領取」看後端的發放紀錄
  const backendGrants = (grants: CoinGrant[]) => {
    vi.spyOn(shopApi, 'claimDailyReward').mockResolvedValue({
      wallet: { coinBalance: 15, gemBalance: 0 },
      isGranted: false,
    });
    return vi.spyOn(shopApi, 'getCoinGrants').mockResolvedValue(grants);
  };

  it('「已領取」以後端為準：達成每日目標、但還沒有目標獎勵（要 10 分鐘加目標）時不標示', async () => {
    profileWith(30);
    const grants = backendGrants([{ type: 'activity', amount: 10 }]);
    // 目標 30 分鐘、運動 30 分鐘：首頁顯示已達成，目標獎勵要合計 40 分鐘才發（FR-COIN-02、06）
    renderPage(() =>
      Promise.resolve(
        data({ activities: [{ ...DONE, movingSec: 30 * 60, startedAt: Date.now() }] }),
      ),
    );
    expect(await screen.findByText(/已達成 30 \/ 30/)).toBeInTheDocument();
    await waitFor(() =>
      expect(grants).toHaveBeenCalledWith(expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/)),
    );
    await act(() => Promise.resolve());

    expect(within(dailyCard()).queryByText(copy.rewardClaimed)).not.toBeInTheDocument();
  });

  it('「已領取」以後端為準：後端發了今天的目標獎勵就標示，首頁不跳獎勵視窗', async () => {
    profileWith(30);
    backendGrants([
      { type: 'activity', amount: 10 },
      { type: 'daily_goal', amount: 5 },
    ]);
    renderPage(() => Promise.resolve(data({ activities: [{ ...DONE, startedAt: Date.now() }] })));
    await screen.findByText(copy.dailyTitle);

    expect(await within(dailyCard()).findByText(copy.rewardClaimed)).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: copy.dailyRewardTitle })).not.toBeInTheDocument();
  });

  it('沒達成每日目標時不查發放紀錄，也不標示「已領取」', async () => {
    profileWith(30);
    const grants = backendGrants([{ type: 'daily_goal', amount: 5 }]);
    renderPage(() => Promise.resolve(data({ activities: [] })));
    expect(await screen.findByText('0 / 30 分鐘')).toBeInTheDocument();
    await act(() => Promise.resolve());

    expect(grants).not.toHaveBeenCalled();
    expect(within(dailyCard()).queryByText(copy.rewardClaimed)).not.toBeInTheDocument();
  });

  it('先看過首頁（沒達標）、做完運動再回首頁：快取的舊資料更新後也要跳出獎勵視窗', async () => {
    profileWith(30);
    resetSampleCharacter();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = (load: () => Promise<HomeData>) => (
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <HomePage load={load} />
        </MemoryRouter>
      </QueryClientProvider>
    );
    const first = render(view(() => Promise.resolve(data({ activities: [] }))));
    await screen.findByText('今日運動目標');
    first.unmount();

    render(view(() => Promise.resolve(data({ activities: [{ ...DONE, startedAt: Date.now() }] }))));
    expect(
      await screen.findByRole('dialog', { name: copy.dailyRewardTitle }, { timeout: 4000 }),
    ).toBeInTheDocument();
  });

  it('沒達成每日目標、或沒設定每日目標時不跳出獎勵視窗', async () => {
    profileWith(null);
    resetSampleCharacter();
    renderPage(() => Promise.resolve(data()));
    await screen.findByText(copy.dailyTitleUnset);
    expect(screen.queryByRole('dialog', { name: copy.dailyRewardTitle })).not.toBeInTheDocument();
  });

  it('週目標達成發荷包蛋，同一週只發一次，之後改目標也不再發', async () => {
    profileWith(30);
    resetSampleCharacter();
    const load = () => Promise.resolve(data({ activities: [{ ...DONE, startedAt: Date.now() }] }));
    const claim = vi.spyOn(shopApi, 'claimWeeklyReward');
    const first = renderPage(load);
    await vi.waitFor(() => expect(claim).toHaveBeenCalled());
    await expect(claim.mock.results[0]?.value).resolves.toMatchObject({ isGranted: true });
    first.unmount();

    localStorage.setItem('daemon-run:weekly-goal:v1:u1', '1');
    renderPage(load);
    await vi.waitFor(() => expect(claim.mock.calls.length).toBeGreaterThan(1));
    await expect(claim.mock.results.at(-1)?.value).resolves.toMatchObject({ isGranted: false });
  });

  describe('「還沒有運動紀錄」提示', () => {
    const card = () =>
      screen.getByRole('heading', { name: copy.dailyTitleUnset }).closest('section')!;

    it('沒設定每日目標、今日時數為 0 時，提示代替時數顯示，沒有百分比', async () => {
      profileWith(null);
      renderPage(() => Promise.resolve(data({ activities: [] })));

      expect(await screen.findByText(copy.dailyTitleUnset)).toBeInTheDocument();
      expect(within(card()).getByText(copy.empty)).toBeInTheDocument();
      expect(within(card()).queryByText('0 分鐘')).not.toBeInTheDocument();
      expect(within(card()).queryByText(/%/)).not.toBeInTheDocument();
    });

    it('今日有運動時顯示時數，不顯示提示', async () => {
      profileWith(null);
      renderPage(() => Promise.resolve(data()));

      expect(await screen.findByText('21 分鐘')).toBeInTheDocument();
      expect(screen.queryByText(copy.empty)).not.toBeInTheDocument();
    });

    it('有設定每日目標時不顯示', async () => {
      profileWith(30);
      renderPage(() => Promise.resolve(data({ activities: [] })));

      expect(await screen.findByText(copy.dailyTitle)).toBeInTheDocument();
      expect(screen.queryByText(copy.empty)).not.toBeInTheDocument();
    });
  });

  it('載入失敗可重試', async () => {
    vi.spyOn(userApi, 'getProfile').mockResolvedValue({ nickname: '小跑' } as Profile);
    const load = vi
      .fn<() => Promise<HomeData>>()
      .mockRejectedValueOnce(new Error('x'))
      .mockResolvedValue(data());
    renderPage(load);
    fireEvent.click(await screen.findByRole('button', { name: zhTW.state.retry }));
    expect(await screen.findByRole('heading', { name: /嗨，小跑/ })).toBeInTheDocument();
  });

  it('招呼語跟著個人資料的暱稱', async () => {
    vi.spyOn(userApi, 'getProfile').mockResolvedValue({ nickname: '阿明' } as Profile);
    renderPage(() => Promise.resolve(data()));

    expect(await screen.findByRole('heading', { name: /嗨，阿明/ })).toBeInTheDocument();
  });

  it('個人資料還沒載到（網路慢）時招呼語的名稱留空，不用預設名稱', async () => {
    vi.spyOn(userApi, 'getProfile').mockReturnValue(new Promise(() => {}));
    renderPage(() => Promise.resolve(data()));

    expect(await screen.findByRole('heading', { name: /嗨，！/ })).toBeInTheDocument();
    expect(screen.queryByText(/小跑/)).toBeNull();
  });

  it('載入中顯示狀態', () => {
    renderPage(() => new Promise(() => {}));
    expect(screen.getByRole('status')).toBeInTheDocument();
  });
});

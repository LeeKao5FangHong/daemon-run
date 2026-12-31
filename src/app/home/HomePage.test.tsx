import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  grantBadges,
  markBadgesSeen,
  resetNewBadges,
  useNewBadges,
} from '@/features/badge/newBadgeStore';
import { badgeApi } from '@/features/badge';
import { friendApi } from '@/features/friend/api';
import { subscribeSimulatedNudge } from '@/features/friend/simulatedNudge';
import { shopApi } from '@/features/character/api';
import type { CoinGrant } from '@/features/character/types';
import { resetSampleCharacter } from '@/features/character/api.sample';
import { activityApi, activityKeys } from '@/features/history';
import type { ActivitySummary } from '@/features/history/types';
import { userApi, type Profile } from '@/features/user/api';
import { ToastHost } from '@/components/ToastHost';
import { ApiError } from '@/lib/apiError';
import { zhTW } from '@/locales/zh-TW';

import { HomePage } from './HomePage';
import { addDays, localToday, mondayOf } from './progress';

// 測試功能的開關（NFR-COM-14）；預設開啟，和開發環境一樣
const testTools = vi.hoisted(() => ({ isEnabled: true }));
vi.mock('@/lib/testTools', () => ({
  get isTestToolsEnabled() {
    return testTools.isEnabled;
  },
}));

const copy = zhTW.home;

const PROFILE: Profile = {
  id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
  email: 'run@example.com',
  nickname: '小跑',
  gender: 'female',
  heightCm: 160,
  weightKg: 50,
  timezone: 'Asia/Taipei',
  unitSystem: 'metric',
  defaultActivityType: 'run',
  dailyGoalMinutes: 30,
  weeklyGoalCount: 5,
  pendingDailyGoal: null,
  pendingWeeklyGoal: null,
  isFirstDailyGoal: true,
  isFirstWeeklyGoal: true,
  deletionRequestedAt: null,
};

const today = () => localToday(Date.now(), 'Asia/Taipei');

/** 本週一往後 days 天（台灣時區） */
const thisWeek = (days: number) => addDays(mondayOf(today()), days);

let count = 0;
function record(localDate: string, overrides: Partial<ActivitySummary> = {}): ActivitySummary {
  count += 1;
  const startedAt = Date.parse(`${localDate}T08:00:00+08:00`) + count * 1000;
  return {
    id: `a${count}`,
    type: 'run',
    startedAt,
    endedAt: startedAt + 1_800_000,
    movingSec: 21 * 60,
    localDate,
    distanceM: 2000,
    avgSpeedMps: 2,
    kcal: 100,
    isHidden: false,
    title: '跑步',
    mood: null,
    ...overrides,
  };
}

/** 個人資料與本週紀錄；預設今天一筆 21 分鐘 */
function mockData(profile: Partial<Profile> = {}, items?: ActivitySummary[]) {
  vi.spyOn(userApi, 'getProfile').mockResolvedValue({ ...PROFILE, ...profile });
  return vi
    .spyOn(activityApi, 'getActivities')
    .mockResolvedValue({ items: items ?? [record(today())], nextCursor: null });
}

function newClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function renderPage(hasToast = false, client = newClient()) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <HomePage />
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
const weekCard = () => screen.getByRole('link', { name: new RegExp(copy.weekTitle) });

const href = (name: string | RegExp) => screen.getByRole('link', { name }).getAttribute('href');

// 電腦版（lg 以上）才有「設定」捷徑
function asDesktop() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width'),
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

describe('首頁（#68）', () => {
  it('新增、編修或刪除紀錄後（紀錄資料失效），今日運動目標跟著更新', async () => {
    const getActivities = mockData({}, [record(today(), { movingSec: 10 * 60 })]);
    const client = newClient();
    renderPage(false, client);
    expect(await screen.findByText('10 / 30 分鐘')).toBeInTheDocument();

    getActivities.mockResolvedValue({
      items: [record(today(), { movingSec: 10 * 60 }), record(today(), { movingSec: 20 * 60 })],
      nextCursor: null,
    });
    await act(() => client.invalidateQueries({ queryKey: activityKeys.all }));

    expect(await screen.findByText('已達成 / 30 分鐘')).toBeInTheDocument();
    expect(getActivities).toHaveBeenCalledTimes(2);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    resetNewBadges();
    testTools.isEnabled = true;
    cleanup();
  });

  it('NFR-COM-14 測試功能關閉時，手機版首頁沒有「測試」鈕，最後一格仍是「商店」', async () => {
    testTools.isEnabled = false;
    mockData();
    renderPage();
    const shortcuts = await screen.findByRole('navigation', { name: copy.shortcuts });

    expect(screen.queryByRole('button', { name: zhTW.badge.testEarned })).not.toBeInTheDocument();
    expect(shortcuts.children).toHaveLength(6);
    expect(shortcuts.lastElementChild).toHaveTextContent(zhTW.menu.shop);
  });

  it('NFR-COM-14 測試功能關閉時，電腦版首頁沒有「測試」鈕，五個捷徑照常、最後一格留空', async () => {
    asDesktop();
    testTools.isEnabled = false;
    mockData();
    renderPage();
    const shortcuts = await screen.findByRole('navigation', { name: copy.shortcuts });

    expect(screen.queryByRole('button', { name: zhTW.badge.testEarned })).not.toBeInTheDocument();
    expect(Array.from(shortcuts.children, (tile) => tile.textContent)).toEqual([
      copy.links.records,
      copy.links.overview,
      copy.links.badges,
      zhTW.nav.notifications,
      copy.links.settings,
    ]);
  });

  it('按首頁的「測試」看完獲得動畫後，徽章捷徑標示有新徽章', async () => {
    mockData();
    renderPage();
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
    mockData();
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: zhTW.badge.testEarned }));
    fireEvent.click(screen.getByRole('button', { name: zhTW.home.testDialog.close }));
    expect(screen.queryByRole('button', { name: zhTW.home.testDialog.badge })).toBeNull();
  });

  it('按「測試」選「清除已有徽章」，測試取得的徽章清空，捷徑不再標示新徽章', async () => {
    grantBadges(['christmas-2026']);
    mockData();
    renderPage(true);
    render(<GrantedProbe />);
    expect(screen.getByTestId('granted')).toHaveTextContent('1');
    fireEvent.click(await screen.findByRole('button', { name: zhTW.badge.testEarned }));
    fireEvent.click(screen.getByRole('button', { name: zhTW.home.testDialog.clearBadges }));

    expect(await screen.findByText(zhTW.home.testDialog.badgesCleared)).toBeInTheDocument();
    expect(screen.getByTestId('granted')).toHaveTextContent('0');
  });

  it('按「測試」選「清除後端徽章資料」，呼叫後端清除並提示；失敗時提示失敗', async () => {
    const clear = vi.spyOn(badgeApi, 'clearMyBadges');
    mockData();
    renderPage(true);
    fireEvent.click(await screen.findByRole('button', { name: zhTW.badge.testEarned }));
    fireEvent.click(screen.getByRole('button', { name: zhTW.home.testDialog.clearBackendBadges }));
    expect(await screen.findByText(zhTW.home.testDialog.backendBadgesCleared)).toBeInTheDocument();
    expect(clear).toHaveBeenCalledTimes(1);

    clear.mockRejectedValueOnce(new Error('not_found'));
    fireEvent.click(await screen.findByRole('button', { name: zhTW.badge.testEarned }));
    fireEvent.click(screen.getByRole('button', { name: zhTW.home.testDialog.clearBackendBadges }));
    expect(await screen.findByText(zhTW.home.testDialog.backendBadgesFailed)).toBeInTheDocument();
  });

  it('按「測試」選「獲得 100 荷包蛋」，呼叫後端並提示；失敗時提示失敗', async () => {
    const grant = vi.spyOn(shopApi, 'grantTestCoins');
    mockData();
    renderPage(true);
    fireEvent.click(await screen.findByRole('button', { name: zhTW.badge.testEarned }));
    fireEvent.click(screen.getByRole('button', { name: zhTW.home.testDialog.coins }));
    expect(await screen.findByText(zhTW.home.testDialog.coinsGranted)).toBeInTheDocument();
    expect(grant).toHaveBeenCalledTimes(1);

    grant.mockRejectedValueOnce(new Error('not_found'));
    fireEvent.click(await screen.findByRole('button', { name: zhTW.badge.testEarned }));
    fireEvent.click(screen.getByRole('button', { name: zhTW.home.testDialog.coins }));
    expect(await screen.findByText(zhTW.home.testDialog.testFailed)).toBeInTheDocument();
  });

  it('按「測試」選「獲得服裝」，向後端要一件並提示名稱；都已擁有時提示', async () => {
    const grant = vi
      .spyOn(shopApi, 'grantTestOutfit')
      .mockResolvedValueOnce({ kind: 'accessory', id: 'cap', name: '棒球帽' });
    mockData();
    renderPage(true);
    fireEvent.click(await screen.findByRole('button', { name: zhTW.badge.testEarned }));
    fireEvent.click(screen.getByRole('button', { name: zhTW.home.testDialog.outfit }));
    // 播獲得動畫：先是「獲得新服裝！」，再顯示名稱
    expect(await screen.findByText(zhTW.home.testDialog.outfitIntro)).toBeInTheDocument();
    expect(await screen.findByText('棒球帽', undefined, { timeout: 4000 })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: zhTW.badge.earnedOverlay.close }));
    await waitFor(() =>
      expect(screen.queryByText(zhTW.home.testDialog.outfitIntro)).not.toBeInTheDocument(),
    );

    grant.mockResolvedValueOnce(null);
    fireEvent.click(await screen.findByRole('button', { name: zhTW.badge.testEarned }));
    fireEvent.click(screen.getByRole('button', { name: zhTW.home.testDialog.outfit }));
    expect(await screen.findByText(zhTW.home.testDialog.outfitNone)).toBeInTheDocument();
  });

  it('按「測試」選「清除所有已擁有物品」，呼叫後端；失敗時提示', async () => {
    const clear = vi.spyOn(shopApi, 'clearTestOutfits');
    mockData();
    renderPage(true);
    fireEvent.click(await screen.findByRole('button', { name: zhTW.badge.testEarned }));
    fireEvent.click(screen.getByRole('button', { name: zhTW.home.testDialog.clear }));
    expect(await screen.findByText(zhTW.home.testDialog.cleared)).toBeInTheDocument();
    expect(clear).toHaveBeenCalledTimes(1);

    clear.mockRejectedValueOnce(new Error('not_found'));
    fireEvent.click(await screen.findByRole('button', { name: zhTW.badge.testEarned }));
    fireEvent.click(screen.getByRole('button', { name: zhTW.home.testDialog.clear }));
    expect(await screen.findByText(zhTW.home.testDialog.testFailed)).toBeInTheDocument();
  });

  it('按「測試」選「重置今日獎勵領取」「清除目標與生效紀錄」「讓待生效的目標立即生效」，各呼叫後端', async () => {
    const reset = vi.spyOn(shopApi, 'resetTodayCoinGrants');
    const clearGoals = vi.spyOn(userApi, 'clearTestGoals').mockResolvedValue(undefined);
    const applyGoals = vi.spyOn(userApi, 'applyTestGoals').mockResolvedValue(undefined);
    mockData();
    renderPage(true);
    const open = async () =>
      fireEvent.click(await screen.findByRole('button', { name: zhTW.badge.testEarned }));

    await open();
    fireEvent.click(screen.getByRole('button', { name: zhTW.home.testDialog.resetDailyReward }));
    expect(await screen.findByText(zhTW.home.testDialog.dailyRewardReset)).toBeInTheDocument();
    expect(reset).toHaveBeenCalledTimes(1);

    await open();
    fireEvent.click(screen.getByRole('button', { name: zhTW.home.testDialog.clearGoals }));
    expect(await screen.findByText(zhTW.home.testDialog.goalsCleared)).toBeInTheDocument();
    expect(clearGoals).toHaveBeenCalledTimes(1);

    await open();
    fireEvent.click(screen.getByRole('button', { name: zhTW.home.testDialog.applyGoals }));
    expect(await screen.findByText(zhTW.home.testDialog.goalsApplied)).toBeInTheDocument();
    expect(applyGoals).toHaveBeenCalledTimes(1);
  });

  it('按「測試」選「模擬被催促」，通知提示小窗（小窗本身掛在全站，不在這個頁面）', async () => {
    const received: unknown[] = [];
    const unsubscribe = subscribeSimulatedNudge((nudge) => received.push(nudge));
    mockData();
    renderPage(true);
    fireEvent.click(await screen.findByRole('button', { name: zhTW.badge.testEarned }));
    fireEvent.click(screen.getByRole('button', { name: zhTW.home.testDialog.simulateNudge }));
    await waitFor(() => expect(received).toHaveLength(1));
    unsubscribe();
  });

  it('按「測試」選「重置催促次數」，呼叫後端並提示；失敗時提示失敗', async () => {
    const reset = vi.spyOn(friendApi, 'resetTestNudges');
    mockData();
    renderPage(true);
    fireEvent.click(await screen.findByRole('button', { name: zhTW.badge.testEarned }));
    fireEvent.click(screen.getByRole('button', { name: zhTW.home.testDialog.resetNudges }));
    expect(await screen.findByText(zhTW.home.testDialog.nudgesReset)).toBeInTheDocument();
    expect(reset).toHaveBeenCalledTimes(1);

    reset.mockRejectedValueOnce(new Error('not_found'));
    fireEvent.click(await screen.findByRole('button', { name: zhTW.badge.testEarned }));
    fireEvent.click(screen.getByRole('button', { name: zhTW.home.testDialog.resetNudges }));
    expect(await screen.findByText(zhTW.home.testDialog.testFailed)).toBeInTheDocument();
  });

  it('電腦版按「設定」在首頁開視窗，內容同設定頁，可以關掉', async () => {
    asDesktop();
    mockData();
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: copy.links.settings }));

    const dialog = screen.getByRole('dialog', { name: zhTW.menu.settings });
    expect(dialog).toContainElement(screen.getByRole('button', { name: zhTW.user.profile.title }));
    expect(dialog).toContainElement(screen.getByRole('button', { name: zhTW.notify.settings }));

    fireEvent.click(screen.getByRole('button', { name: zhTW.menu.closeSettings }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('設定視窗點外面的空白處會關閉，點視窗裡面不會', async () => {
    asDesktop();
    mockData();
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: copy.links.settings }));
    const dialog = screen.getByRole('dialog', { name: zhTW.menu.settings });
    // 測試環境沒有版面，視窗範圍是 0，座標 (10, 10) 就在視窗外
    fireEvent.click(within(dialog).getByRole('button', { name: zhTW.user.profile.title }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(dialog, { clientX: 10, clientY: 10 });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('電腦版按今日運動目標開設定視窗，並展開「設定目標」', async () => {
    asDesktop();
    mockData();
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: copy.dailyEdit }));

    const dialog = screen.getByRole('dialog', { name: zhTW.menu.settings });
    expect(
      within(dialog).getByRole('button', { name: zhTW.user.goal.title, expanded: true }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: zhTW.user.profile.title, expanded: false }),
    ).toBeInTheDocument();
  });

  it('較窄的畫面按今日運動目標進設定頁，並指定「設定目標」', async () => {
    mockData();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <HomePage />
          <Where />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: copy.dailyEdit }));

    expect(screen.getByTestId('where')).toHaveTextContent('/profile?section=goal');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('按「本週運動進度」在首頁上開運動心情日曆', async () => {
    mockData();
    renderPage();

    fireEvent.click(await screen.findByRole('link', { name: new RegExp(copy.weekTitle) }));

    expect(screen.getByRole('dialog', { name: zhTW.menu.mood })).toBeInTheDocument();
  });

  it('有還沒看過的徽章時，徽章捷徑上色並帶 NEW', async () => {
    grantBadges(['run-first']);
    mockData();
    renderPage();

    const link = await screen.findByRole('link', { name: new RegExp(zhTW.badge.hasNewBadge) });
    expect(link).toHaveAttribute('href', '/badges');
    // 紅底白色「!」圖樣
    expect(link.querySelector('circle[fill="#ff7a7a"]')).not.toBeNull();
    expect(link.querySelector('circle')).toHaveAttribute('fill', 'var(--color-yellow)');

    act(() => markBadgesSeen());
    expect(link.querySelector('circle[fill="#ff7a7a"]')).toBeNull();
    expect(link.querySelector('circle')).toHaveAttribute('fill', 'none');
  });

  it('AC-HOME-01 暱稱「小明」、本週還沒有紀錄：招呼語含暱稱並顯示鼓勵文字', async () => {
    mockData({ nickname: '小明' }, []);
    renderPage();
    expect(await screen.findByRole('heading', { name: /嗨，小明/ })).toBeInTheDocument();
    // 完全沒有紀錄：要等「有沒有任何紀錄」的查詢回來才顯示
    expect(await screen.findByText(copy.empty)).toBeInTheDocument();
  });

  it('本週沒有紀錄、但以前有紀錄（任何日期、任何運動類型）：不顯示鼓勵文字', async () => {
    const getActivities = mockData({ nickname: '小明' }, []);
    // 本週的查詢有日期下限，回空；沒有日期條件的「有沒有任何紀錄」查詢回一筆較早的
    getActivities.mockImplementation((filters) =>
      Promise.resolve({
        items: filters.fromDay === null ? [record('2026-01-05', { type: 'ride' })] : [],
        nextCursor: null,
      }),
    );
    renderPage();
    expect(await screen.findByRole('heading', { name: /嗨，小明/ })).toBeInTheDocument();
    await waitFor(() =>
      expect(getActivities.mock.calls.some(([filters]) => filters.fromDay === null)).toBe(true),
    );
    expect(screen.queryByText(copy.empty)).not.toBeInTheDocument();
  });

  it('AC-HOME-02 每日目標 30 分鐘、今天 21 分 30 秒：顯示「21 / 30 分鐘」與 71%', async () => {
    mockData({}, [record(today(), { movingSec: 21 * 60 + 30 })]);
    renderPage();
    expect(await screen.findByText('21 / 30 分鐘')).toBeInTheDocument();
    expect(screen.getByText('71%')).toBeInTheDocument();
  });

  it('AC-HOME-03 今天兩筆各 20 分鐘：顯示「已達成 / 30 分鐘」與 100%', async () => {
    mockData({}, [
      record(today(), { movingSec: 20 * 60 }),
      record(today(), { movingSec: 20 * 60 }),
    ]);
    renderPage();

    expect(await screen.findByText('已達成 / 30 分鐘')).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(screen.queryByText('133%')).not.toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: copy.dailyTitle })).toHaveValue(100);
  });

  it('AC-HOME-04 沒設定每日目標：標題「今日運動時數」，只顯示 21 分鐘，沒有百分比與進度條', async () => {
    mockData({ dailyGoalMinutes: null });
    renderPage();

    expect(await screen.findByText(copy.dailyTitleUnset)).toBeInTheDocument();
    expect(screen.getByText('21 分鐘')).toHaveClass('text-right');
    expect(
      screen.queryByRole('progressbar', { name: copy.dailyTitleUnset }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(copy.dailyTitle)).not.toBeInTheDocument();
    expect(screen.queryByText(/%/)).not.toBeInTheDocument();
  });

  it('AC-HOME-05 今天唯一一筆已隱藏：只讀未隱藏的紀錄，顯示「0 / 30 分鐘」與 0%', async () => {
    // 後端不回傳隱藏的紀錄
    const getActivities = mockData({}, []);
    renderPage();

    expect(await screen.findByText('0 / 30 分鐘')).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(getActivities.mock.calls[0][0]).toMatchObject({ includeHidden: false });
  });

  it('首頁用目前生效的每日目標，待生效的修改不影響', async () => {
    mockData({
      dailyGoalMinutes: 60,
      pendingDailyGoal: { minutes: 20, effectiveFrom: addDays(today(), 1) },
    });
    renderPage();
    expect(await screen.findByText('21 / 60 分鐘')).toBeInTheDocument();
    expect(screen.getByText('35%')).toBeInTheDocument();
  });

  it('AC-HOME-06 每週目標 3 天、週一與週三有紀錄（週三開心）：「2 / 3 天」，打勾、開心、空格', async () => {
    mockData({ weeklyGoalCount: 3 }, [record(thisWeek(0)), record(thisWeek(2), { mood: 'happy' })]);
    renderPage();

    expect(await screen.findByText('2 / 3 天')).toBeInTheDocument();
    const marks = within(
      screen.getByRole('link', { name: new RegExp(copy.weekTitle) }),
    ).getAllByRole('listitem');
    expect(marks).toHaveLength(3);
    expect(marks[0]).toHaveTextContent(copy.achieved);
    expect(marks[1]).toHaveTextContent(copy.mood.happy);
    expect(marks[2]).toHaveTextContent(/^$/);
  });

  it('AC-HOME-07 每週目標 1 天、週一到週三都有紀錄：「3 / 1 天」，3 格都是達成日', async () => {
    mockData({ weeklyGoalCount: 1 }, [
      record(thisWeek(0)),
      record(thisWeek(1)),
      record(thisWeek(2)),
    ]);
    renderPage();

    expect(await screen.findByText('3 / 1 天')).toBeInTheDocument();
    const marks = within(
      screen.getByRole('link', { name: new RegExp(copy.weekTitle) }),
    ).getAllByRole('listitem');
    expect(marks).toHaveLength(3);
    for (const mark of marks) expect(mark).toHaveTextContent(copy.achieved);
    // 達成每週目標也不顯示「已完成」標籤，只看天數與圈圈
    expect(within(weekCard()).queryByText('已完成')).not.toBeInTheDocument();
  });

  it('已領取每日運動獎勵：剛領到與之前就領過，卡片都標示「已領取」；沒達標不標示', async () => {
    resetSampleCharacter();
    mockData({}, [record(today(), { movingSec: 40 * 60 })]);
    const first = renderPage(true);
    await userEvent.click(
      await screen.findByRole('button', { name: '開心收下' }, { timeout: 4000 }),
    );
    expect(await within(dailyCard()).findByText(copy.rewardClaimed)).toBeInTheDocument();
    first.unmount();

    // 同一天重進首頁：不跳視窗，但仍標示已領取
    renderPage();
    await screen.findByText(copy.dailyTitle);
    expect(await within(dailyCard()).findByText(copy.rewardClaimed)).toBeInTheDocument();
    cleanup();

    // 還沒達標：不標示
    resetSampleCharacter();
    mockData({}, []);
    renderPage();
    await screen.findByText(copy.dailyTitle);
    expect(within(dailyCard()).queryByText(copy.rewardClaimed)).not.toBeInTheDocument();
  });

  const dailyRewardTitle = zhTW.shop.dailyReward.title;

  // 接後端時首頁不發每日獎勵（目標獎勵在新增紀錄時發放），「已領取」看後端的發放紀錄
  const backendGrants = (grants: CoinGrant[]) => {
    vi.spyOn(shopApi, 'claimDailyReward').mockResolvedValue({
      wallet: { coinBalance: 15, gemBalance: 0 },
      isGranted: false,
    });
    return vi.spyOn(shopApi, 'getCoinGrants').mockResolvedValue(grants);
  };

  it('「已領取」以後端為準：達成每日目標、但還沒有目標獎勵（要 10 分鐘加目標）時不標示', async () => {
    const grants = backendGrants([{ type: 'activity', amount: 10 }]);
    // 目標 30 分鐘、運動 30 分鐘：首頁顯示已達成，目標獎勵要合計 40 分鐘才發（FR-COIN-02、06）
    mockData({ dailyGoalMinutes: 30 }, [record(today(), { movingSec: 30 * 60 })]);
    renderPage();
    expect(await screen.findByText('已達成 / 30 分鐘')).toBeInTheDocument();
    await waitFor(() => expect(grants).toHaveBeenCalledWith(today()));
    await act(() => Promise.resolve());

    expect(within(dailyCard()).queryByText(copy.rewardClaimed)).not.toBeInTheDocument();
  });

  it('「已領取」以後端為準：後端發了今天的目標獎勵就標示，首頁不跳獎勵視窗', async () => {
    backendGrants([
      { type: 'activity', amount: 10 },
      { type: 'daily_goal', amount: 5 },
    ]);
    mockData({ dailyGoalMinutes: 30 }, [record(today(), { movingSec: 40 * 60 })]);
    renderPage();
    await screen.findByText(copy.dailyTitle);

    expect(await within(dailyCard()).findByText(copy.rewardClaimed)).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: dailyRewardTitle })).not.toBeInTheDocument();
  });

  it('沒達成每日目標時不查發放紀錄，也不標示「已領取」', async () => {
    const grants = backendGrants([{ type: 'daily_goal', amount: 5 }]);
    mockData({ dailyGoalMinutes: 30 }, []);
    renderPage();
    expect(await screen.findByText('0 / 30 分鐘')).toBeInTheDocument();
    await act(() => Promise.resolve());

    expect(grants).not.toHaveBeenCalled();
    expect(within(dailyCard()).queryByText(copy.rewardClaimed)).not.toBeInTheDocument();
  });

  // 本週卡片的「已領取」也看後端：每週目標獎勵列在這週週一的發放紀錄（FR-COIN-28）
  it('本週達成每週目標、後端發了這週的每週目標獎勵：本週卡片標示「已領取」，天數照舊', async () => {
    const grants = backendGrants([{ type: 'weekly_goal', amount: 10 }]);
    mockData({ weeklyGoalCount: 1 });
    renderPage();
    expect(await screen.findByText('1 / 1 天')).toBeInTheDocument();

    expect(await within(weekCard()).findByText(copy.rewardClaimed)).toBeInTheDocument();
    expect(grants).toHaveBeenCalledWith(mondayOf(today()));
    expect(within(weekCard()).queryByText('已完成')).not.toBeInTheDocument();
  });

  it('本週達成每週目標、但後端沒有這週的每週目標獎勵（例如都是上線前的紀錄）時不標示「已領取」', async () => {
    const grants = backendGrants([{ type: 'activity', amount: 10 }]);
    mockData({ weeklyGoalCount: 1 });
    renderPage();
    expect(await screen.findByText('1 / 1 天')).toBeInTheDocument();
    await waitFor(() => expect(grants).toHaveBeenCalledWith(mondayOf(today())));
    await act(() => Promise.resolve());

    expect(within(weekCard()).queryByText(copy.rewardClaimed)).not.toBeInTheDocument();
  });

  it('本週還沒達成每週目標時不查這週的發放紀錄，也不標示「已領取」', async () => {
    const grants = backendGrants([{ type: 'weekly_goal', amount: 10 }]);
    mockData({ weeklyGoalCount: 3 });
    renderPage();
    expect(await screen.findByText('1 / 3 天')).toBeInTheDocument();
    await act(() => Promise.resolve());

    expect(grants).not.toHaveBeenCalled();
    expect(within(weekCard()).queryByText(copy.rewardClaimed)).not.toBeInTheDocument();
  });

  // 只是附帶的標示：失敗時不標示，首頁照常顯示、不跳錯誤畫面（同今日運動目標；NFR-COM-08 的錯誤畫面給主要內容）
  it('查這週的發放紀錄失敗時不標示「已領取」，也不顯示錯誤', async () => {
    const grants = vi
      .spyOn(shopApi, 'getCoinGrants')
      .mockRejectedValue(new ApiError(500, 'unknown'));
    mockData({ weeklyGoalCount: 1 });
    renderPage();
    expect(await screen.findByText('1 / 1 天')).toBeInTheDocument();
    await waitFor(() => expect(grants).toHaveBeenCalledWith(mondayOf(today())));
    await act(() => Promise.resolve());

    expect(within(weekCard()).queryByText(copy.rewardClaimed)).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('達成每日運動目標跳出「每日任務完成！」，一個按鈕收下，同一天只跳一次', async () => {
    resetSampleCharacter();
    mockData({}, [record(today(), { movingSec: 40 * 60 })]);
    const first = renderPage(true);
    const dialog = await screen.findByRole('dialog', { name: dailyRewardTitle });
    expect(dialog).toHaveTextContent('已獲得5 荷包蛋！');
    expect(within(dialog).getAllByRole('button')).toHaveLength(1);
    await userEvent.click(within(dialog).getByRole('button', { name: '開心收下' }));
    // 收下後跳小提示
    expect(await screen.findByText('已收下 5 荷包蛋')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    first.unmount();

    // 同一天重進首頁不再跳出
    renderPage();
    await screen.findByText(copy.dailyTitle);
    expect(screen.queryByRole('dialog', { name: dailyRewardTitle })).not.toBeInTheDocument();
  });

  it('沒達成每日目標、或沒設定每日目標時不跳出獎勵視窗', async () => {
    resetSampleCharacter();
    mockData({ dailyGoalMinutes: null }, [record(today(), { movingSec: 40 * 60 })]);
    renderPage();
    await screen.findByText(copy.dailyTitleUnset);
    expect(screen.queryByRole('dialog', { name: dailyRewardTitle })).not.toBeInTheDocument();
  });

  it('沒設定每日目標、今天還沒運動時，今日卡片顯示 0 分鐘，鼓勵文字只在招呼語下面', async () => {
    mockData({ dailyGoalMinutes: null }, []);
    renderPage();
    const card = (await screen.findByRole('heading', { name: copy.dailyTitleUnset })).closest(
      'section',
    )!;
    expect(within(card).getByText(`0 ${copy.unit}`)).toBeInTheDocument();
    expect(within(card).queryByText(copy.empty)).not.toBeInTheDocument();
    expect(await screen.findAllByText(copy.empty)).toHaveLength(1);
  });

  it('心情「普通」的達成日顯示普通', async () => {
    mockData({}, [record(today(), { mood: 'neutral' })]);
    renderPage();
    expect(await screen.findByText(copy.mood.neutral)).toBeInTheDocument();
  });

  it('NFR-COM-10 今天與本週依個人資料的時區：台灣週一早上，洛杉磯還是上週日', async () => {
    // 台灣 2026-12-14（週一）08:00 = 洛杉磯 2026-12-13（週日）16:00；只換 Date，不影響畫面的計時器
    vi.useFakeTimers({ now: Date.parse('2026-12-14T08:00:00+08:00'), toFake: ['Date'] });
    try {
      mockData({ timezone: 'America/Los_Angeles' }, [
        // 洛杉磯的今天（週日）
        record('2026-12-13', { movingSec: 10 * 60 }),
        // 洛杉磯本週的週二
        record('2026-12-08', { movingSec: 10 * 60 }),
        // 台灣的今天，對洛杉磯是下週，不算
        record('2026-12-14', { movingSec: 5 * 60 }),
      ]);
      renderPage();

      expect(await screen.findByText('10 / 30 分鐘')).toBeInTheDocument();
      expect(screen.getByText('2 / 5 天')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('按鈕與本週進度連到對應頁面', async () => {
    mockData();
    renderPage();
    await screen.findByRole('heading', { name: /嗨，小跑/ });
    expect(href(new RegExp(copy.weekTitle))).toBe('/mood-calendar');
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

  it('AC-HOME-08 讀取本週紀錄失敗：顯示一般用語與重試、不顯示錯誤碼，重試成功後顯示首頁', async () => {
    mockData();
    vi.mocked(activityApi.getActivities)
      .mockRejectedValueOnce(new Error('E_500'))
      .mockResolvedValue({ items: [record(today())], nextCursor: null });
    renderPage();

    const retry = await screen.findByRole('button', { name: zhTW.state.retry });
    expect(screen.getByText(zhTW.state.errorTitle)).toBeInTheDocument();
    expect(screen.queryByText(/E_500/)).not.toBeInTheDocument();
    fireEvent.click(retry);
    expect(await screen.findByRole('heading', { name: /嗨，小跑/ })).toBeInTheDocument();
  });

  it('讀不到個人資料時顯示錯誤；重試只重讀個人資料，讀到後才讀本週紀錄', async () => {
    const getActivities = mockData();
    vi.mocked(userApi.getProfile).mockRejectedValueOnce(new Error('E_500'));
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: zhTW.state.retry }));
    expect(await screen.findByRole('heading', { name: /嗨，小跑/ })).toBeInTheDocument();
    // 沒有時區時不讀紀錄：只有個人資料讀到後的那一次
    expect(getActivities).toHaveBeenCalledTimes(1);
  });

  it('載入中顯示狀態', () => {
    vi.spyOn(userApi, 'getProfile').mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(screen.getByRole('status')).toBeInTheDocument();
  });
});

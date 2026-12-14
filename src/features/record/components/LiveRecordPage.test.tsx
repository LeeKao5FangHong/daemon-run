import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import { recordingApi } from '../api';
import type { GeoFix } from '../geo/locationSource';
import { LiveRecordPage } from './LiveRecordPage';

// GPS 模式用測試用的假定位來源（#82）
const geo = vi.hoisted(() => ({
  emit: (_fix: GeoFix) => undefined as void,
}));
vi.mock('../geo/getLocationSource', async () => {
  const { fakeLocationSource } = await import('../geo/fakeLocationSource');
  const fake = fakeLocationSource();
  geo.emit = fake.emit;
  return { getLocationSource: () => fake.source };
});
const fixAt = (t: number, lat: number): GeoFix => ({
  t,
  lat,
  lon: 121.5,
  altM: null,
  hAccM: 5,
  vAccM: null,
  speedMps: null,
});
const CREATED = { activityId: 'x', version: 1, kcal: 250, brokenRecords: [], badges: [] };
// 等手機暫存建立完成（非同步）
const settleAsync = () => act(async () => void (await vi.advanceTimersByTimeAsync(0)));
// 結算前送兩個定位點，GPS 紀錄才能上傳
async function walkTwoPoints() {
  await settleAsync();
  act(() => {
    geo.emit(fixAt(Date.now(), 25));
    geo.emit(fixAt(Date.now() + 1000, 25.001));
  });
}

const START = new Date(2026, 11, 10, 10, 0, 0).getTime();
const MINUTE = 60_000;
const copy = zhTW.workout;

// 定位完、選完運動進到頁面（停在準備畫面）；gps 是定位畫面的結果，沒帶是訊號不穩
function renderEntry(type = 'run', gps?: 'off' | 'stable') {
  const router = createMemoryRouter(
    [
      { path: '/workout/select', element: <p>選擇頁</p> },
      { path: '/workout/live/:activityType', element: <LiveRecordPage /> },
      { path: '/', element: <p>首頁內容</p> },
      { path: '/record/new', element: <p>建立紀錄頁</p> },
      { path: '/badges', element: <p>徽章頁</p> },
    ],
    {
      initialEntries: [
        '/workout/select',
        { pathname: `/workout/live/${type}`, state: gps ? { gps } : null },
      ],
      initialIndex: 1,
    },
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const scenes = () => screen.getAllByTestId('scene');

// 倒數 3、2、1、START 各 1 秒
const countDown = () => [0, 1, 2, 3].forEach(() => advance(1000));

// 按下開始運動並倒數完
function renderPage(type = 'run') {
  const router = renderEntry(type);
  click(zhTW.home.start);
  countDown();
  return router;
}
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const goBack = (router: ReturnType<typeof renderPage>) => act(() => router.navigate(-1));
const pressDialog = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name, hidden: true }));

// 模擬重新整理或關分頁；有攔截時回 true
function unload() {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('計時中頁面', () => {
  it('開始前只有提示文字與「開始運動」，不計時、離開不提醒', async () => {
    const confirm = vi.spyOn(window, 'confirm');
    const router = renderEntry();

    expect(screen.getByRole('heading', { name: /運動了嗎/ })).toBeInTheDocument();
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: copy.pause })).not.toBeInTheDocument();
    expect(unload()).toBe(false);
    await goBack(router);
    expect(confirm).not.toHaveBeenCalled();
    expect(screen.getByText('選擇頁')).toBeInTheDocument();
  });

  it('按「開始運動」後倒數 3、2、1、START，之後才開始計時', () => {
    renderEntry();

    click(zhTW.home.start);
    for (const text of ['3', '2', '1', copy.countdownGo]) {
      expect(screen.getByText(text)).toBeInTheDocument();
      expect(screen.queryByRole('timer')).not.toBeInTheDocument();
      advance(1000);
    }
    expect(screen.queryByText(copy.countdownGo)).not.toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:00');
  });

  it('開始運動就顯示 GPS 提示，暫停後仍在', () => {
    renderPage();

    expect(screen.getByRole('alert')).toHaveTextContent(copy.activeTitle);
    advance(MINUTE);
    click(copy.pause);
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('GPS 提示可以收起，只留標題，再按一下展開', () => {
    renderPage();
    const toggle = screen.getByRole('button', { name: new RegExp(copy.activeTitle) });

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveAccessibleName(copy.activeTitle);
    expect(toggle).toHaveTextContent(copy.activeTitle);
    fireEvent.click(toggle);
    expect(toggle).toHaveAccessibleName(new RegExp(copy.activeText));
  });

  it('換時段時舊背景留著、新背景淡入，淡完只留新的', () => {
    renderEntry();
    expect(scenes()).toHaveLength(1);
    // 停在計時頁跨過 15:30，從白天換成黃昏
    vi.setSystemTime(new Date(2026, 11, 10, 15, 30));
    advance(30_000);
    expect(scenes()).toHaveLength(2);
    expect(document.querySelector('[data-period]')).toHaveAttribute('data-period', 'dusk');
    // jsdom 沒有 AnimationEvent，React 在這裡監聽的是有前綴的事件名
    fireEvent(scenes()[1], new Event('webkitAnimationEnd', { bubbles: true }));
    expect(scenes()).toHaveLength(1);
  });

  it('GPS 提示 10 秒後自己收起；自己展開後就不再收', () => {
    renderPage();
    const toggle = screen.getByRole('button', { name: new RegExp(copy.activeTitle) });

    advance(10_000);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    advance(MINUTE);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });

  it('開始前在畫面上方標出運動方式；測試鈕可以切換時段', () => {
    renderEntry();

    expect(screen.getByText(zhTW.activityType.run)).toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: /測試時段/ });
    for (const [label, period] of [
      ['白天', 'day'],
      ['傍晚', 'dusk'],
      ['晚上', 'night'],
    ]) {
      fireEvent.click(toggle);
      expect(toggle).toHaveTextContent(label as string);
      expect(document.querySelector('[data-period]')).toHaveAttribute('data-period', period);
    }
    fireEvent.click(toggle);
    expect(toggle).toHaveTextContent('自動');
  });

  // 模擬超過一小時要重畫三千多次，和其他測試一起跑時會超過預設的 5 秒
  it('顯示運動類型、經過時間與「紀錄中」', { timeout: 20_000 }, () => {
    renderPage();

    expect(screen.getByRole('heading', { name: zhTW.activityType.run })).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:00');
    expect(screen.getByRole('status')).toHaveTextContent(copy.recording);
    advance(61 * MINUTE + 5000);
    expect(screen.getByRole('timer')).toHaveTextContent('01:01:05');
  });

  it('暫停後時間停住、顯示「已暫停」與「繼續」', () => {
    renderPage();

    advance(5 * MINUTE);
    click(copy.pause);
    advance(3 * MINUTE);
    expect(screen.getByRole('timer')).toHaveTextContent('00:05:00');
    expect(screen.getByRole('status')).toHaveTextContent(copy.paused);
    click(copy.resume);
    advance(2 * MINUTE);
    expect(screen.getByRole('timer')).toHaveTextContent('00:07:00');
  });

  it('GPS 模式顯示距離、配速、爬升三欄，沒有定位資料顯示「—」，沒有熱量', () => {
    renderPage();

    expect(screen.getByText(`${copy.pace} /km`)).toBeInTheDocument();
    expect(screen.getAllByText(zhTW.stat.empty)).toHaveLength(3);
    expect(screen.queryByText(/kcal|熱量/)).not.toBeInTheDocument();
  });

  it('沒有使用 GPS 時只計時：不顯示數據區，提示結束需手動補登', () => {
    renderEntry('run', 'off');
    click(zhTW.home.start);
    countDown();

    expect(screen.queryByText(`${copy.pace} /km`)).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(copy.timingTitle);
    expect(screen.getByRole('alert')).toHaveTextContent(copy.timingText);
    expect(screen.queryByText(copy.lostTitle)).not.toBeInTheDocument();
  });

  it('訊號穩定時提示 GPS 使用中，不提示訊號中斷', async () => {
    renderEntry('run', 'stable');
    click(zhTW.home.start);
    countDown();
    await walkTwoPoints();

    expect(screen.getByRole('alert')).toHaveTextContent(copy.activeTitle);
    expect(screen.queryByText(copy.lostTitle)).not.toBeInTheDocument();
  });

  it('FR-REC-11 精度不足仍選擇開始，30 秒收不到定位點：提示 GPS 訊號中斷並持續計時', () => {
    renderEntry('run');
    click(zhTW.home.start);
    countDown();
    advance(30_000);
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:30');

    expect(screen.getByRole('alert')).toHaveTextContent(copy.lostTitle);
    expect(screen.queryByText(copy.activeTitle)).not.toBeInTheDocument();
  });

  it('瀏覽器沒有螢幕常亮功能時，倒數請使用者保持螢幕開啟', () => {
    expect('wakeLock' in navigator).toBe(false);
    renderEntry();
    click(zhTW.home.start);

    expect(screen.getByText(copy.keepScreenOn)).toBeInTheDocument();
    expect(screen.queryByText(copy.countdownHint)).not.toBeInTheDocument();
  });

  it('瀏覽器有螢幕常亮功能時，倒數顯示螢幕將保持常亮', () => {
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: {
        request: vi.fn().mockResolvedValue({ release: vi.fn(), addEventListener: vi.fn() }),
      },
    });
    try {
      renderEntry();
      click(zhTW.home.start);

      expect(screen.getByText(copy.countdownHint)).toBeInTheDocument();
      expect(screen.queryByText(copy.keepScreenOn)).not.toBeInTheDocument();
    } finally {
      Reflect.deleteProperty(navigator, 'wakeLock');
    }
  });

  it('自行車顯示速度', () => {
    renderPage('ride');

    expect(screen.getByText(`${copy.speed} km/h`)).toBeInTheDocument();
  });

  it('按畫面上的返回鈕也會先確認', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderPage();

    await act(async () => click(zhTW.nav.back));
    expect(confirm).toHaveBeenCalledWith(copy.leaveConfirm);
    expect(screen.getByText('選擇頁')).toBeInTheDocument();
  });

  it('不認得的類型回到選擇頁', () => {
    renderEntry('swim');

    expect(screen.getByText('選擇頁')).toBeInTheDocument();
  });

  it('按返回後取消，留在計時頁並繼續計時', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const router = renderPage();

    advance(5 * MINUTE);
    await goBack(router);
    expect(confirm).toHaveBeenCalledWith(copy.leaveConfirm);
    advance(MINUTE);
    expect(screen.getByRole('timer')).toHaveTextContent('00:06:00');
  });

  it('按返回後確認，離開計時頁', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const router = renderPage();

    await goBack(router);
    expect(screen.getByText('選擇頁')).toBeInTheDocument();
  });

  it('暫停中重新整理或關閉分頁也要先確認，離開頁面後不再攔', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const router = renderPage();

    click(copy.pause);
    expect(unload()).toBe(true);
    await goBack(router);
    expect(unload()).toBe(false);
  });

  it('未滿 10 分鐘按結束：直接提示未滿，捨棄需再確認，最後回首頁不再提醒', async () => {
    const confirm = vi.spyOn(window, 'confirm');
    const router = renderPage();

    advance(5 * MINUTE);
    click(copy.finish);
    expect(screen.queryByText(copy.endTitle)).not.toBeInTheDocument();
    expect(screen.getByText(copy.shortTitle)).toBeInTheDocument();
    pressDialog(copy.discard);
    expect(screen.getByText(copy.giveUpTitle)).toBeInTheDocument();
    await act(async () => pressDialog(copy.giveUp));
    expect(confirm).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe('/');
  });

  it('滿 10 分鐘直接結算，上傳後顯示時間，回首頁不再提醒', async () => {
    const confirm = vi.spyOn(window, 'confirm');
    vi.spyOn(recordingApi, 'uploadGpsActivity').mockResolvedValue(CREATED);
    const router = renderPage();
    await walkTwoPoints();

    advance(25 * MINUTE);
    click(copy.finish);
    await act(async () => {
      pressDialog(copy.settle);
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText('25:00')).toBeInTheDocument();
    expect(document.querySelectorAll('.badge-confetti').length).toBeGreaterThan(0);
    expect(unload()).toBe(false);
    await act(async () => fireEvent.click(screen.getByRole('link', { name: copy.backHome })));
    expect(confirm).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe('/');
  });

  it('從結算頁看徽章再返回：回到同一張結算頁，不重播獲得動畫', async () => {
    vi.spyOn(recordingApi, 'uploadGpsActivity').mockResolvedValue(CREATED);
    const router = renderPage();
    await walkTwoPoints();
    advance(25 * MINUTE);
    click(copy.finish);
    await act(async () => {
      pressDialog(copy.settle);
      await vi.advanceTimersByTimeAsync(0);
    });
    // 等範例徽章載入、獲得動畫可以關閉
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(
      screen.getByRole('dialog', { name: new RegExp(`^${zhTW.badge.earnedOverlay.label}`) }),
    ).toBeInTheDocument();
    // 多枚徽章時一次只換下一批，按到動畫關掉為止
    for (
      let i = 0;
      i < 5 &&
      screen.queryByRole('dialog', { name: new RegExp(`^${zhTW.badge.earnedOverlay.label}`) });
      i += 1
    ) {
      fireEvent.keyDown(document, { key: 'Escape' });
      await act(() => vi.advanceTimersByTimeAsync(5000));
    }
    expect(
      screen.queryByRole('dialog', { name: new RegExp(`^${zhTW.badge.earnedOverlay.label}`) }),
    ).not.toBeInTheDocument();

    await act(async () => fireEvent.click(screen.getByRole('link', { name: copy.viewBadge })));
    expect(screen.getByText('徽章頁')).toBeInTheDocument();
    await goBack(router);
    await act(() => vi.advanceTimersByTimeAsync(5000));

    expect(screen.getByText(copy.resultTitle)).toBeInTheDocument();
    expect(screen.getByText('25:00')).toBeInTheDocument();
    expect(
      screen.queryByRole('dialog', { name: new RegExp(`^${zhTW.badge.earnedOverlay.label}`) }),
    ).not.toBeInTheDocument();
  });

  it('超過 10 分鐘放棄也直接回首頁，不進結算頁', async () => {
    const confirm = vi.spyOn(window, 'confirm');
    const router = renderPage();

    advance(25 * MINUTE);
    click(copy.finish);
    pressDialog(copy.giveUpLink);
    await act(async () => pressDialog(copy.giveUp));
    expect(confirm).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe('/');
  });

  it('結算頁的新徽章顯示這次取得的數量與名稱', async () => {
    vi.spyOn(recordingApi, 'uploadGpsActivity').mockResolvedValue(CREATED);
    renderPage('walk');
    await walkTwoPoints();

    advance(10 * MINUTE);
    click(copy.finish);
    await act(async () => {
      pressDialog(copy.settle);
      await vi.advanceTimersByTimeAsync(0);
    });
    // 範例徽章資料是非同步取得的
    await act(async () => void (await vi.advanceTimersByTimeAsync(500)));

    // 有新徽章：先跳獲得徽章動畫（開場字樣）
    expect(
      screen.getByRole('dialog', { name: zhTW.badge.earnedOverlay.intro }),
    ).toBeInTheDocument();
    expect(screen.getByText(copy.badgeCount(3))).toBeInTheDocument();
    expect(screen.getByText(/第一次紀錄、第一次健走、/)).toBeInTheDocument();
  });

  it.each(['off', 'stable'] as const)(
    '定位結果 %s 且沒收到定位點：結算先帶著時間到建立紀錄頁，不跳離開提示',
    async (gps) => {
      const confirm = vi.spyOn(window, 'confirm');
      const router = renderEntry('run', gps);
      click(zhTW.home.start);
      for (let i = 0; i < 4; i += 1) advance(1000);
      await settleAsync();

      advance(11 * MINUTE);
      click(copy.finish);
      await act(async () => {
        pressDialog(copy.settle);
        await vi.advanceTimersByTimeAsync(0);
      });

      expect(screen.getByText('建立紀錄頁')).toBeInTheDocument();
      expect(router.state.location.state).toMatchObject({ activityType: 'run', durationSec: 660 });
      expect(confirm).not.toHaveBeenCalled();
    },
  );

  it('開發用的「＋10 分鐘」鈕讓經過時間多 10 分鐘（只計時）', () => {
    renderEntry('run', 'off');
    click(zhTW.home.start);
    countDown();

    click('測試：＋10 分鐘');
    advance(1000);

    expect(screen.getByRole('timer')).toHaveTextContent('00:10:01');
  });

  it('提示框選繼續運動就回到計時', () => {
    renderPage();

    advance(10 * MINUTE);
    click(copy.finish);
    pressDialog(copy.keepMoving);
    expect(screen.queryByText(copy.endTitle)).not.toBeInTheDocument();
    advance(MINUTE);
    expect(screen.getByRole('timer')).toHaveTextContent('00:11:00');
  });

  it('未滿 10 分鐘的警告選繼續運動也回到計時', () => {
    renderPage();

    click(copy.finish);
    pressDialog(copy.keepRecording);
    expect(screen.queryByText(copy.shortTitle)).not.toBeInTheDocument();
    advance(MINUTE);
    expect(screen.getByRole('timer')).toHaveTextContent('00:01:00');
  });
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { zhTW } from '@/locales/zh-TW';
import { signedInWrapper } from '@/test/consentFixture';
import type { LegalDocument } from '@/types/legal';

import { recordingApi } from '../api';
import type { GeoFix } from '../geo/locationSource';
import { CreateRecordPage } from './CreateRecordPage';
import { LiveRecordPage } from './LiveRecordPage';

// 目前登入者（暫存只處理自己的紀錄）
const USER_ID = 'user-1';
vi.mock('@/features/user', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useAuth: () => ({ user: { id: USER_ID } }),
}));

// GPS 模式用測試用的假定位來源（#82）
const geo = vi.hoisted(() => ({
  emit: (_fix: GeoFix) => undefined as void,
  watch: undefined as unknown as ReturnType<typeof vi.fn>,
}));
vi.mock('../geo/getLocationSource', async () => {
  const { fakeLocationSource } = await import('../geo/fakeLocationSource');
  const fake = fakeLocationSource();
  geo.emit = fake.emit;
  geo.watch = vi.fn(fake.source.watch);
  return { getLocationSource: () => ({ ...fake.source, watch: geo.watch }) };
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
const CREATED = {
  activityId: 'x',
  version: 1,
  kcal: 250,
  brokenRecords: [],
  badges: [],
  coins: { items: [], isTooOld: false },
};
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
function renderEntry(type = 'run', gps?: 'off' | 'stable', createPage = <p>建立紀錄頁</p>) {
  const router = createMemoryRouter(
    [
      { path: '/workout/select', element: <p>選擇頁</p> },
      { path: '/workout/live/:activityType', element: <LiveRecordPage /> },
      { path: '/', element: <p>首頁內容</p> },
      { path: '/record/new', element: createPage },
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
function renderPage(type = 'run', createPage?: React.ReactElement) {
  const router = renderEntry(type, undefined, createPage);
  click(zhTW.home.start);
  countDown();
  return router;
}
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const goBack = (router: ReturnType<typeof renderPage>) => act(() => router.navigate(-1));
const pressDialog = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name, hidden: true }));
// 結算後停在建立紀錄頁：按建立、在提示窗確認才上傳
async function submitForm() {
  click(zhTW.record.create);
  await act(async () => {
    const dialog = screen.getByRole('dialog', { hidden: true });
    fireEvent.click(within(dialog).getByRole('button', { name: zhTW.record.create, hidden: true }));
    await vi.advanceTimersByTimeAsync(0);
  });
  await settleAsync();
}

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

  it('部署版（非開發環境）也顯示「測試時段」與「＋10 分鐘」鈕', () => {
    vi.stubEnv('DEV', false);
    renderEntry();
    expect(screen.getByRole('button', { name: /測試時段/ })).toBeInTheDocument();
    click(zhTW.home.start);
    countDown();
    expect(screen.getByRole('button', { name: '測試：＋10 分鐘' })).toBeInTheDocument();
    vi.unstubAllEnvs();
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
    const router = renderPage('run', <CreateRecordPage />);
    await walkTwoPoints();

    advance(25 * MINUTE);
    click(copy.finish);
    await act(async () => {
      pressDialog(copy.settle);
      await vi.advanceTimersByTimeAsync(0);
    });
    await settleAsync();
    await submitForm();
    expect(screen.getByText('25:00')).toBeInTheDocument();
    expect(document.querySelectorAll('.badge-confetti').length).toBeGreaterThan(0);
    expect(unload()).toBe(false);
    await act(async () => fireEvent.click(screen.getByRole('link', { name: copy.backHome })));
    expect(confirm).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe('/');
  });

  it('上傳回應沒有取得徽章時，結算頁沒有新徽章', async () => {
    vi.spyOn(recordingApi, 'uploadGpsActivity').mockResolvedValue(CREATED);
    renderPage('run', <CreateRecordPage />);
    await walkTwoPoints();
    advance(25 * MINUTE);
    click(copy.finish);
    await act(async () => {
      pressDialog(copy.settle);
      await vi.advanceTimersByTimeAsync(0);
    });
    await settleAsync();
    await submitForm();
    await act(() => vi.advanceTimersByTimeAsync(5000));

    expect(screen.getByText(copy.resultTitle)).toBeInTheDocument();
    expect(screen.queryByText(copy.newBadge)).not.toBeInTheDocument();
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

describe('沒有同意定位資料說明', () => {
  it.each([
    ['AC-REC-35 還沒同意時直接開啟計時頁：不讀定位，只計時', ['location'], 0],
    ['同意過：照常讀定位', [], 1],
  ] as [string, LegalDocument[], number][])('%s', (_name, pending, watchCount) => {
    geo.watch.mockClear();
    const { Wrapper } = signedInWrapper(pending);
    const router = createMemoryRouter(
      [{ path: '/workout/live/:activityType', element: <LiveRecordPage /> }],
      { initialEntries: [{ pathname: '/workout/live/run', state: { gps: 'stable' } }] },
    );
    render(
      <Wrapper>
        <RouterProvider router={router} />
      </Wrapper>,
    );
    click(zhTW.home.start);
    countDown();
    expect(geo.watch).toHaveBeenCalledTimes(watchCount);
  });
});

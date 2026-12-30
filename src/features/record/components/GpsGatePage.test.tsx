import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { consentApi } from '@/features/user/consentApi';
import { ApiError } from '@/lib/apiError';
import { zhTW } from '@/locales/zh-TW';
import { signedInWrapper } from '@/test/consentFixture';
import { currentVersion, type LegalDocument } from '@/types/legal';

import type { GeoFix, LocationError } from '../geo/locationSource';
import { GpsGatePage } from './GpsGatePage';

const geo = vi.hoisted(() => ({
  emit: (_fix: GeoFix) => undefined as void,
  fail: (_error: LocationError) => undefined as void,
  // 向瀏覽器要定位的次數；瀏覽器在第一次要定位時才會詢問權限
  watch: undefined as unknown as ReturnType<typeof vi.fn>,
}));
vi.mock('../geo/getLocationSource', async () => {
  const { fakeLocationSource } = await import('../geo/fakeLocationSource');
  const fake = fakeLocationSource();
  geo.emit = fake.emit;
  geo.fail = fake.fail;
  geo.watch = vi.fn(fake.source.watch);
  return { getLocationSource: () => ({ ...fake.source, watch: geo.watch }) };
});
const fix = (hAccM: number): GeoFix => ({
  t: 0,
  lat: 25,
  lon: 121.5,
  altM: null,
  hAccM,
  vAccM: null,
  speedMps: null,
});

const copy = zhTW.workout;

function renderPage() {
  const router = createMemoryRouter(
    [
      { path: '/workout/gps', element: <GpsGatePage /> },
      { path: '/workout/select', element: <p>選擇頁</p> },
      { path: '/record/new', element: <p>建立紀錄頁</p> },
    ],
    { initialEntries: ['/workout/gps'] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const pressDialog = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name, hidden: true }));

describe('定位流程', () => {
  it('先問定位權限；允許後停在搜尋畫面，不會自己跳走', () => {
    vi.useFakeTimers();
    renderPage();

    expect(screen.getByRole('heading', { name: copy.permissionTitle })).toBeInTheDocument();
    click(copy.allow);
    act(() => void vi.advanceTimersByTime(60_000));
    expect(screen.getByText(copy.searching)).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('稍後再說顯示無法使用 GPS；只計時一樣去選運動', async () => {
    const router = renderPage();

    click(copy.later);
    expect(screen.getByRole('heading', { name: copy.deniedTitle })).toBeInTheDocument();
    await act(async () => click(copy.timerOnly));
    expect(router.state.location.pathname).toBe('/workout/select');
    expect(router.state.location.state).toEqual({ gps: 'off' });
  });

  it('AC-REC-09 開始 GPS 紀錄並拒絕權限：顯示開啟說明與「只計時」「改用手動輸入」', async () => {
    const router = renderPage();

    click(copy.allow);
    act(() => geo.fail('denied'));

    expect(screen.getByRole('heading', { name: copy.deniedTitle })).toBeInTheDocument();
    expect(screen.getByText(/在「權限」找到「位置」/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: copy.timerOnly })).toBeInTheDocument();
    await act(async () => click(copy.manualInput));
    expect(router.state.location.pathname).toBe('/record/new');
  });

  it('收到精度 50 公尺以內的定位點：訊號穩定', () => {
    renderPage();

    click(copy.allow);
    act(() => geo.emit(fix(12)));
    expect(screen.getByText(copy.stableTitle)).toBeInTheDocument();
  });

  it('收到精度差於 50 公尺的定位點：精度不足並顯示誤差', () => {
    renderPage();

    click(copy.allow);
    act(() => geo.emit(fix(83.4)));
    expect(screen.getByRole('heading', { name: copy.weakTitle })).toBeInTheDocument();
    expect(screen.getByText('GPS 誤差 83 m')).toBeInTheDocument();
  });

  it('訊號穩定：按繼續去選擇運動', async () => {
    const router = renderPage();

    click(copy.allow);
    act(() => geo.emit(fix(12)));
    expect(screen.getByText(copy.stableTitle)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: copy.cancel })).not.toBeInTheDocument();
    await act(async () => click(copy.proceed));
    expect(router.state.location.pathname).toBe('/workout/select');
    expect(router.state.location.state).toEqual({ gps: 'stable' });
  });

  it('訊號不穩顯示精度不足，繼續等待回到搜尋', () => {
    renderPage();

    click(copy.allow);
    act(() => geo.emit(fix(83.4)));
    expect(screen.getByRole('heading', { name: copy.weakTitle })).toBeInTheDocument();
    click(copy.wait);
    expect(screen.getByText(copy.searching)).toBeInTheDocument();
  });

  it('訊號失效顯示無法使用 GPS', () => {
    renderPage();

    click(copy.allow);
    act(() => geo.fail('unavailable'));
    expect(screen.getByRole('heading', { name: copy.deniedTitle })).toBeInTheDocument();
  });

  it('搜尋中取消可以選擇不使用 GPS，帶著這個選擇去選運動', async () => {
    const router = renderPage();

    click(copy.allow);
    click(copy.cancel);
    await act(async () => pressDialog(copy.startWithoutGps));
    expect(router.state.location.pathname).toBe('/workout/select');
    expect(router.state.location.state).toEqual({ gps: 'off' });
  });

  it('選擇運動按上一頁回到定位畫面並重新定位，再上一頁離開', async () => {
    const router = renderPage();

    click(copy.allow);
    act(() => geo.emit(fix(12)));
    await act(async () => click(copy.proceed));
    expect(router.state.location.pathname).toBe('/workout/select');
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe('/workout/gps');
    expect(screen.getByText(copy.searching)).toBeInTheDocument();
  });

  it('不使用 GPS 去選運動，上一頁回到權限畫面', async () => {
    const router = renderPage();

    click(copy.later);
    await act(async () => click(copy.timerOnly));
    await act(() => router.navigate(-1));
    expect(screen.getByRole('heading', { name: copy.permissionTitle })).toBeInTheDocument();
  });

  it('設定關閉 GPS：已允許也顯示權限頁，按允許才重新開啟並搜尋', async () => {
    localStorage.setItem('daemon-run:gps', 'off');
    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      value: { query: () => Promise.resolve({ state: 'granted' }) },
    });
    renderPage();

    await act(async () => {});
    expect(screen.getByRole('heading', { name: copy.permissionTitle })).toBeInTheDocument();
    click(copy.allow);
    expect(screen.getByText(copy.searching)).toBeInTheDocument();
    expect(localStorage.getItem('daemon-run:gps')).toBe('on');
    Reflect.deleteProperty(navigator, 'permissions');
    localStorage.clear();
  });

  it('已經允許定位：不顯示權限頁，直接搜尋', async () => {
    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      value: { query: () => Promise.resolve({ state: 'granted' }) },
    });
    renderPage();

    expect(await screen.findByText(copy.searching)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: copy.permissionTitle })).not.toBeInTheDocument();
    Reflect.deleteProperty(navigator, 'permissions');
  });

  it('關閉 GPS 並選「一律不」：不問定位，直接只計時去選運動', async () => {
    localStorage.setItem('daemon-run:gps', 'off');
    localStorage.setItem('daemon-run:gps-never-ask', 'true');
    const router = renderPage();

    await act(async () => {});
    expect(router.state.location.pathname).toBe('/workout/select');
    expect(router.state.location.state).toEqual({ gps: 'off' });
    localStorage.clear();
  });
});

describe('定位資料同意', () => {
  const title = zhTW.legal.names.location;
  const dialog = () => screen.queryByRole('dialog', { name: title });
  const press = (name: string) =>
    fireEvent.click(within(dialog()!).getByRole('button', { name, hidden: true }));
  // 內容載入後才能按「同意」
  const waitForContent = () =>
    waitFor(() =>
      expect(within(dialog()!).getByRole('button', { name: '同意', hidden: true })).toBeEnabled(),
    );
  const allowInBrowser = () =>
    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      value: { query: () => Promise.resolve({ state: 'granted' }) },
    });

  function renderSignedIn(pending: LegalDocument[]) {
    geo.watch.mockClear();
    const { Wrapper } = signedInWrapper(pending);
    const router = createMemoryRouter(
      [
        { path: '/workout/gps', element: <GpsGatePage /> },
        { path: '/workout/select', element: <p>選擇頁</p> },
        { path: '/record/new', element: <p>建立紀錄頁</p> },
      ],
      { initialEntries: ['/workout/gps'] },
    );
    render(
      <Wrapper>
        <RouterProvider router={router} />
      </Wrapper>,
    );
    return router;
  }

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    Reflect.deleteProperty(navigator, 'permissions');
  });

  it('AC-REC-33 先跳出同意彈窗，按「同意」並記錄後才向瀏覽器要定位', async () => {
    const agree = vi.spyOn(consentApi, 'agree').mockResolvedValue({ pendingConsents: [] });
    renderSignedIn(['location']);

    click(copy.allow);
    await waitForContent();
    expect(
      within(dialog()!).getByRole('heading', { name: '什麼時候讀取', hidden: true }),
    ).toBeInTheDocument();
    expect(geo.watch).not.toHaveBeenCalled();
    press('同意');

    expect(await screen.findByText(copy.searching)).toBeInTheDocument();
    expect(agree).toHaveBeenCalledWith([
      { document: 'location', version: currentVersion('location') },
    ]);
    expect(geo.watch).toHaveBeenCalledTimes(1);
    expect(dialog()).not.toBeInTheDocument();
    expect(localStorage.getItem('daemon-run:gps')).toBe('on');
  });

  it('AC-REC-34 瀏覽器已允許定位但沒同意過：停在說明頁，同意後才開始定位', async () => {
    allowInBrowser();
    vi.spyOn(consentApi, 'agree').mockResolvedValue({ pendingConsents: [] });
    renderSignedIn(['location']);

    await act(async () => {});
    expect(screen.getByRole('heading', { name: copy.permissionTitle })).toBeInTheDocument();
    expect(geo.watch).not.toHaveBeenCalled();
    click(copy.allow);
    await waitForContent();
    expect(geo.watch).not.toHaveBeenCalled();
    press('同意');
    await waitFor(() => expect(geo.watch).toHaveBeenCalledTimes(1));
  });

  it('AC-REC-35 不同意：不讀定位、GPS 關閉，可以只計時或手動輸入', async () => {
    allowInBrowser();
    const agree = vi.spyOn(consentApi, 'agree');
    const router = renderSignedIn(['location']);

    click(copy.allow);
    press('不同意');

    expect(screen.getByRole('heading', { name: copy.deniedTitle })).toBeInTheDocument();
    // 原因是沒有同意，不是瀏覽器沒開權限
    expect(screen.getByText(/你沒有同意使用定位資料/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: copy.manualInput })).toBeInTheDocument();
    expect(localStorage.getItem('daemon-run:gps')).toBe('off');
    await act(async () => click(copy.timerOnly));
    expect(router.state.location).toMatchObject({
      pathname: '/workout/select',
      state: { gps: 'off' },
    });
    expect(geo.watch).not.toHaveBeenCalled();
    expect(agree).not.toHaveBeenCalled();
  });

  it('AC-REC-36 在其他裝置同意過：不跳出彈窗', async () => {
    renderSignedIn([]);
    click(copy.allow);
    expect(dialog()).not.toBeInTheDocument();
    expect(screen.getByText(copy.searching)).toBeInTheDocument();
  });

  it('AC-REC-37 沒有網路時提示無法連線、彈窗還在；不同意後可以只計時', async () => {
    vi.spyOn(consentApi, 'agree').mockRejectedValue(new ApiError(0, 'network'));
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    renderSignedIn(['location']);

    click(copy.allow);
    await waitForContent();
    press('同意');

    expect(await within(dialog()!).findByText(zhTW.state.errorDescription)).toBeInTheDocument();
    expect(geo.watch).not.toHaveBeenCalled();
    press('不同意');
    expect(screen.getByRole('button', { name: copy.timerOnly })).toBeInTheDocument();
  });

  it('關閉彈窗表示還沒決定：留在說明頁，不改 GPS 設定', () => {
    renderSignedIn(['location']);
    click(copy.allow);
    press('關閉');
    expect(dialog()).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: copy.permissionTitle })).toBeInTheDocument();
    expect(localStorage.getItem('daemon-run:gps')).toBeNull();
  });

  it('AC-REC-38 GPS 關閉時，「詢問」顯示說明頁，「一律不」直接只計時，都不讀定位', async () => {
    allowInBrowser();
    localStorage.setItem('daemon-run:gps', 'off');
    renderSignedIn([]);
    await act(async () => {});
    expect(screen.getByRole('heading', { name: copy.permissionTitle })).toBeInTheDocument();
    expect(geo.watch).not.toHaveBeenCalled();

    localStorage.setItem('daemon-run:gps-never-ask', 'true');
    const router = renderSignedIn([]);
    await act(async () => {});
    expect(router.state.location).toMatchObject({
      pathname: '/workout/select',
      state: { gps: 'off' },
    });
    expect(geo.watch).not.toHaveBeenCalled();
  });
});

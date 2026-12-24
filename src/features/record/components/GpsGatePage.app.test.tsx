import { act, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { runBackHandlers } from '@/lib/backHandlers';
import { zhTW } from '@/locales/zh-TW';

import type { GeoFix, LocationError } from '../geo/locationSource';
import type { NativeLocationPermission } from '../native/recordingSetup';
import { GpsGatePage } from './GpsGatePage';

// Android App 裡的定位流程（#238）：權限問原生、被拒時到 App 設定開啟、定位後問通知權限與電池設定
vi.mock('@/lib/platform', () => ({
  isNativeApp: () => true,
  isAndroidApp: () => true,
  hasNativePlugin: () => true,
}));

const native = vi.hoisted(() => ({
  permission: 'prompt' as NativeLocationPermission | null,
  isRestricted: true,
  isDismissed: false,
}));
const setup = vi.hoisted(() => ({
  askNotificationPermissionOnce: vi.fn(async () => undefined),
  openAppSettings: vi.fn(async () => true),
  dismissBatteryHint: vi.fn(() => {
    native.isDismissed = true;
  }),
}));
vi.mock('../native/recordingSetup', () => ({
  ...setup,
  checkNativeLocationPermission: async () => native.permission,
  isBatteryRestricted: async () => native.isRestricted,
  isBatteryHintDismissed: () => native.isDismissed,
}));

const geo = vi.hoisted(() => ({
  emit: (_fix: GeoFix) => undefined as void,
  fail: (_error: LocationError) => undefined as void,
}));
vi.mock('../geo/getLocationSource', async () => {
  const { fakeLocationSource } = await import('../geo/fakeLocationSource');
  const fake = fakeLocationSource();
  geo.emit = fake.emit;
  geo.fail = fake.fail;
  return { getLocationSource: () => fake.source };
});
const fix: GeoFix = {
  t: 0,
  lat: 25,
  lon: 121.5,
  altM: null,
  hAccM: 8,
  vAccM: null,
  speedMps: null,
};

const copy = zhTW.workout;

afterEach(() => {
  native.permission = 'prompt';
  native.isRestricted = true;
  native.isDismissed = false;
  vi.clearAllMocks();
  localStorage.clear();
});

function renderPage() {
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>首頁</p> },
      { path: '/workout/gps', element: <GpsGatePage /> },
      { path: '/workout/select', element: <p>選擇頁</p> },
    ],
    { initialEntries: ['/', '/workout/gps'], initialIndex: 1 },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const settle = () => act(async () => undefined);

describe('定位流程（Android App）', () => {
  it('原生已經允許定位：不顯示權限頁，直接搜尋', async () => {
    native.permission = 'granted';
    renderPage();

    expect(await screen.findByText(copy.searching)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: copy.permissionTitle })).not.toBeInTheDocument();
  });

  it('權限被拒：說明改成 App 設定，並可直接前往設定；回到 App 已開啟就重新定位', async () => {
    renderPage();
    await settle();
    fireEvent.click(await screen.findByRole('button', { name: copy.allow }));
    act(() => geo.fail('denied'));

    expect(screen.getByText(/App 設定的「權限 ＞ 位置」/)).toBeInTheDocument();
    expect(screen.queryByText(/瀏覽器設定/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: copy.openSettings }));
    expect(setup.openAppSettings).toHaveBeenCalled();

    native.permission = 'granted';
    await act(async () => void document.dispatchEvent(new Event('visibilitychange')));
    expect(screen.getByText(copy.searching)).toBeInTheDocument();
  });

  it('定位成功後先問通知權限，再提示一次電池設定；前往設定後不再提示', async () => {
    native.permission = 'granted';
    renderPage();
    await screen.findByText(copy.searching);
    act(() => geo.emit(fix));
    await settle();

    expect(setup.askNotificationPermissionOnce).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('dialog', { hidden: true })).toHaveTextContent(copy.batteryTitle);
    fireEvent.click(screen.getByRole('button', { name: copy.openSettings, hidden: true }));

    expect(setup.openAppSettings).toHaveBeenCalled();
    expect(setup.dismissBatteryHint).toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { hidden: true })).not.toBeInTheDocument();
  });

  it('電池已設為不受限制、或提示關過，就不提示', async () => {
    native.permission = 'granted';
    native.isRestricted = false;
    renderPage();
    await screen.findByText(copy.searching);
    act(() => geo.emit(fix));
    await settle();

    expect(screen.getByText(copy.stableTitle)).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { hidden: true })).not.toBeInTheDocument();
  });

  it('Android 返回鍵和左上角的返回一樣：拒絕畫面回到權限頁，權限頁回首頁', async () => {
    const router = renderPage();
    await settle();
    fireEvent.click(await screen.findByRole('button', { name: copy.later }));
    expect(screen.getByRole('heading', { name: copy.deniedTitle })).toBeInTheDocument();

    act(() => void runBackHandlers());
    expect(screen.getByRole('heading', { name: copy.permissionTitle })).toBeInTheDocument();

    await act(async () => void runBackHandlers());
    expect(router.state.location.pathname).toBe('/');
  });
});

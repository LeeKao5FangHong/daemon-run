import { act, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import type { GeoFix, LocationError } from '../geo/locationSource';
import { GpsGatePage } from './GpsGatePage';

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

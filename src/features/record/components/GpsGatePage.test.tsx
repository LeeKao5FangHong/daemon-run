import { act, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import { GpsGatePage } from './GpsGatePage';

const copy = zhTW.workout;

function renderPage() {
  const router = createMemoryRouter(
    [
      { path: '/workout/gps', element: <GpsGatePage /> },
      { path: '/workout/select', element: <p>選擇頁</p> },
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

  it('稍後再說顯示無法使用 GPS；手動補登一樣去選運動，之後只計時', async () => {
    const router = renderPage();

    click(copy.later);
    expect(screen.getByRole('heading', { name: copy.deniedTitle })).toBeInTheDocument();
    await act(async () => click(copy.manualEntry));
    expect(router.state.location.pathname).toBe('/workout/select');
    expect(router.state.location.state).toEqual({ gps: 'off' });
  });

  it('訊號穩定：按繼續去選擇運動', async () => {
    const router = renderPage();

    click(copy.allow);
    click(copy.testStable);
    expect(screen.getByText(copy.stableTitle)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: copy.cancel })).not.toBeInTheDocument();
    await act(async () => click(copy.proceed));
    expect(router.state.location.pathname).toBe('/workout/select');
    expect(router.state.location.state).toEqual({ gps: 'stable' });
  });

  it('訊號不穩顯示精度不足，繼續等待回到搜尋', () => {
    renderPage();

    click(copy.allow);
    click(copy.testWeak);
    expect(screen.getByRole('heading', { name: copy.weakTitle })).toBeInTheDocument();
    click(copy.wait);
    expect(screen.getByText(copy.searching)).toBeInTheDocument();
  });

  it('訊號失效顯示無法使用 GPS，前往設定回到搜尋', () => {
    renderPage();

    click(copy.allow);
    click(copy.testFailed);
    expect(screen.getByRole('heading', { name: copy.deniedTitle })).toBeInTheDocument();
    click(copy.openSettings);
    expect(screen.getByText(copy.searching)).toBeInTheDocument();
  });

  it('搜尋中取消可以選擇不使用 GPS，帶著這個選擇去選運動', async () => {
    const router = renderPage();

    click(copy.allow);
    click(copy.cancel);
    await act(async () => pressDialog(copy.startWithoutGps));
    expect(router.state.location.pathname).toBe('/workout/select');
    expect(router.state.location.state).toEqual({ gps: 'off' });
  });
});

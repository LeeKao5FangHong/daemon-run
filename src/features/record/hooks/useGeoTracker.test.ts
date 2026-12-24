import { act, renderHook } from '@testing-library/react';
import { flushSync } from 'react-dom';
import type * as ReactDom from 'react-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { fakeLocationSource } from '../geo/fakeLocationSource';
import type { GeoFix } from '../geo/locationSource';
import { useGeoTracker } from './useGeoTracker';

vi.mock('react-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof ReactDom>();
  return { ...actual, flushSync: vi.fn(actual.flushSync) };
});

const T0 = Date.UTC(2026, 11, 25, 0, 0, 0);
const fix = (s: number): GeoFix => ({
  t: T0 + s * 1000,
  lat: 25 + s * 0.00003,
  lon: 121.5,
  altM: null,
  hAccM: 5,
  vAccM: null,
  speedMps: null,
});

function setVisibility(value: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { value, configurable: true });
}

afterEach(() => {
  setVisibility('visible');
  vi.mocked(flushSync).mockClear();
});

describe('useGeoTracker', () => {
  it('頁面隱藏時同步 render 收到的定位點（App 在背景時 WebView 會凍結 React 的排程）', () => {
    const fake = fakeLocationSource();
    const { result } = renderHook(() =>
      useGeoTracker({ source: fake.source, isActive: true, isPaused: false }),
    );

    setVisibility('hidden');
    act(() => {
      fake.emit(fix(0));
      fake.emit(fix(1));
    });

    expect(flushSync).toHaveBeenCalledTimes(2);
    expect(result.current.track.points).toHaveLength(2);
    expect(result.current.lastFixAt).not.toBeNull();
  });

  it('頁面顯示時照常交給 React 排程，不同步 render', () => {
    const fake = fakeLocationSource();
    const { result } = renderHook(() =>
      useGeoTracker({ source: fake.source, isActive: true, isPaused: false }),
    );

    act(() => fake.emit(fix(0)));

    expect(flushSync).not.toHaveBeenCalled();
    expect(result.current.track.points).toHaveLength(1);
  });

  it('暫停中隱藏頁面收到的定位點只更新收到時間，不記進軌跡', () => {
    const fake = fakeLocationSource();
    const { result } = renderHook(() =>
      useGeoTracker({ source: fake.source, isActive: true, isPaused: true }),
    );

    setVisibility('hidden');
    act(() => fake.emit(fix(0)));

    expect(result.current.track.points).toHaveLength(0);
    expect(result.current.lastFixAt).not.toBeNull();
  });
});

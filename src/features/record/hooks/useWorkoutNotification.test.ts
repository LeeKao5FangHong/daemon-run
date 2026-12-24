import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { WorkoutNotificationAction } from '../native/workoutNotification';
import { useWorkoutNotification, workoutNotificationContent } from './useWorkoutNotification';

const native = vi.hoisted(() => ({
  isAvailable: true,
  isShown: true,
  emit: (_action: WorkoutNotificationAction) => undefined as void,
}));
const updateWorkoutNotification = vi.hoisted(() => vi.fn(async () => native.isShown));
const clearWorkoutNotification = vi.hoisted(() => vi.fn());
vi.mock('../native/workoutNotification', () => ({
  isWorkoutNotificationAvailable: () => native.isAvailable,
  updateWorkoutNotification,
  clearWorkoutNotification,
  onWorkoutNotificationAction: (listener: (action: WorkoutNotificationAction) => void) => {
    native.emit = listener;
    return () => {
      native.emit = () => undefined;
    };
  },
}));

afterEach(() => {
  vi.useRealTimers();
  native.isAvailable = true;
  native.isShown = true;
  updateWorkoutNotification.mockClear();
  clearWorkoutNotification.mockClear();
});

describe('紀錄中的常駐通知內容（Android App，#238「鎖定畫面狀態」）', () => {
  it('紀錄中：標題是運動方式，內文是距離，時間交給系統的計時器，按鈕是暫停', () => {
    expect(
      workoutNotificationContent({
        activityType: 'run',
        isPaused: false,
        distanceM: 2345,
        elapsedMs: 754_000,
      }),
    ).toEqual({
      title: '正在紀錄跑步',
      text: '距離 2.35 公里',
      elapsedMs: 754_000,
      isPaused: false,
      actionLabel: '暫停',
    });
  });

  it('暫停中：計時器停住，時間寫在內文，按鈕是繼續', () => {
    const content = workoutNotificationContent({
      activityType: 'ride',
      isPaused: true,
      distanceM: 10_000,
      elapsedMs: 3_725_000,
    });
    expect(content.title).toBe('自行車已暫停');
    expect(content.text).toBe('距離 10.00 公里・時間 01:02:05');
    expect(content.actionLabel).toBe('繼續');
  });

  it('還沒收到定位點時顯示正在搜尋訊號', () => {
    expect(
      workoutNotificationContent({
        activityType: 'walk',
        isPaused: false,
        distanceM: null,
        elapsedMs: 0,
      }).text,
    ).toBe('正在搜尋 GPS 訊號');
  });
});

type HookProps = Parameters<typeof useWorkoutNotification>[0];

function renderNotification(overrides: Partial<HookProps> = {}) {
  const props: HookProps = {
    isActive: true,
    activityType: 'run',
    isPaused: false,
    distanceM: 0,
    getElapsedMs: () => 60_000,
    onPause: vi.fn(),
    onResume: vi.fn(),
    ...overrides,
  };
  const view = renderHook((current: HookProps) => useWorkoutNotification(current), {
    initialProps: props,
  });
  return { ...view, props };
}

const flush = () => act(async () => undefined);

describe('useWorkoutNotification', () => {
  it('開始紀錄就更新通知；距離每多 10 公尺、暫停時再更新，帶當下的運動時間', async () => {
    let elapsedMs = 60_000;
    const { rerender, props } = renderNotification({ getElapsedMs: () => elapsedMs });
    await flush();
    expect(updateWorkoutNotification).toHaveBeenLastCalledWith(
      expect.objectContaining({ text: '距離 0.00 公里', elapsedMs: 60_000 }),
    );

    rerender({ ...props, distanceM: 8 });
    await flush();
    expect(updateWorkoutNotification).toHaveBeenCalledTimes(1);

    elapsedMs = 90_000;
    rerender({ ...props, distanceM: 12 });
    await flush();
    expect(updateWorkoutNotification).toHaveBeenCalledTimes(2);
    expect(updateWorkoutNotification).toHaveBeenLastCalledWith(
      expect.objectContaining({ text: '距離 0.01 公里', elapsedMs: 90_000 }),
    );

    rerender({ ...props, distanceM: 12, isPaused: true });
    await flush();
    expect(updateWorkoutNotification).toHaveBeenLastCalledWith(
      expect.objectContaining({ isPaused: true, actionLabel: '繼續' }),
    );
  });

  it('前景服務的通知還沒出現時，2 秒後再試', async () => {
    vi.useFakeTimers();
    native.isShown = false;
    renderNotification();
    await flush();
    expect(updateWorkoutNotification).toHaveBeenCalledTimes(1);

    native.isShown = true;
    await act(async () => void vi.advanceTimersByTime(2_000));
    expect(updateWorkoutNotification).toHaveBeenCalledTimes(2);
  });

  it('通知上的暫停、繼續按鈕呼叫對應的操作；已經是那個狀態時不重複', async () => {
    const { rerender, props } = renderNotification();
    await flush();

    act(() => native.emit('pause'));
    expect(props.onPause).toHaveBeenCalledTimes(1);
    act(() => native.emit('resume'));
    expect(props.onResume).not.toHaveBeenCalled();

    rerender({ ...props, isPaused: true });
    act(() => native.emit('resume'));
    expect(props.onResume).toHaveBeenCalledTimes(1);
  });

  it('紀錄結束時清掉通知、不再接收按鈕', async () => {
    const { rerender, props } = renderNotification();
    await flush();

    rerender({ ...props, isActive: false });
    act(() => native.emit('pause'));

    expect(clearWorkoutNotification).toHaveBeenCalled();
    expect(props.onPause).not.toHaveBeenCalled();
  });

  it('沒有原生 plugin（網頁、iOS）時什麼都不做', async () => {
    native.isAvailable = false;
    renderNotification();
    await flush();

    expect(updateWorkoutNotification).not.toHaveBeenCalled();
  });
});

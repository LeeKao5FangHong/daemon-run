import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { runBackHandlers } from '@/lib/backHandlers';
import { zhTW } from '@/locales/zh-TW';

import { LiveRecordPage } from './LiveRecordPage';

// Android App 裡的計時中頁面（#238）：不保持常亮、返回鍵退到背景、不打斷其他 App 的音樂、觸覺回饋
vi.mock('@/lib/platform', () => ({
  isNativeApp: () => true,
  isAndroidApp: () => true,
  hasNativePlugin: () => false,
}));
vi.mock('@/features/user', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useAuth: () => ({ user: { id: 'user-1' } }),
}));
vi.mock('../store', async () => {
  const { memoryRecordingStore } = await import('../store/memoryRecordingStore');
  const { switchableRecordingStore } = await import('../store/switchableRecordingStore');
  return { recordingStore: switchableRecordingStore(memoryRecordingStore()) };
});
vi.mock('../geo/getLocationSource', async () => {
  const { fakeLocationSource } = await import('../geo/fakeLocationSource');
  return { getLocationSource: () => fakeLocationSource().source };
});

const minimizeApp = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock('@capacitor/app', () => ({ App: { minimizeApp, addListener: vi.fn() } }));
const haptics = vi.hoisted(() => ({ tapFeedback: vi.fn(), successFeedback: vi.fn() }));
vi.mock('@/lib/haptics', () => haptics);
const audio = vi.hoisted(() => ({ isOtherPlaying: false }));
vi.mock('@/lib/otherAudio', () => ({ isOtherAudioPlaying: async () => audio.isOtherPlaying }));
const useBgm = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useBgm', () => ({ useBgm }));

const copy = zhTW.workout;
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

function renderEntry() {
  const router = createMemoryRouter(
    [
      { path: '/workout/select', element: <p>選擇頁</p> },
      { path: '/workout/live/:activityType', element: <LiveRecordPage /> },
    ],
    {
      initialEntries: [
        '/workout/select',
        { pathname: '/workout/live/run', state: { gps: 'stable' } },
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

async function startRecording() {
  click(zhTW.home.start);
  await act(async () => void (await vi.advanceTimersByTimeAsync(0)));
  [0, 1, 2, 3].forEach(() => advance(1000));
}

const lastBgmTrack = () => useBgm.mock.calls.at(-1)?.[0];

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
  audio.isOtherPlaying = false;
});

describe('計時中頁面（Android App）', () => {
  it('倒數提示可以鎖定螢幕，不要求螢幕常亮（FR-REC-09 在 App 不適用）', () => {
    const request = vi.fn();
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
    renderEntry();
    click(zhTW.home.start);

    expect(screen.getByText(copy.countdownHintApp)).toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();
    Reflect.deleteProperty(navigator, 'wakeLock');
  });

  it('倒數每一秒輕震，START 震重一點', async () => {
    renderEntry();
    await startRecording();

    expect(haptics.tapFeedback.mock.calls.map(([strength]) => strength ?? 'light')).toEqual([
      'light',
      'light',
      'light',
      'medium',
    ]);
  });

  it('返回鍵：倒數中取消倒數，回到準備畫面', () => {
    renderEntry();
    click(zhTW.home.start);

    act(() => void runBackHandlers());

    expect(screen.getByRole('button', { name: zhTW.home.start })).toBeInTheDocument();
  });

  it('返回鍵：紀錄中退到背景繼續紀錄，不離開也不問要不要放棄', async () => {
    const confirm = vi.spyOn(window, 'confirm');
    const router = renderEntry();
    await startRecording();

    act(() => void runBackHandlers());

    expect(minimizeApp).toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe('/workout/live/run');
    expect(screen.getByRole('timer')).toBeInTheDocument();
  });

  it('暫停與繼續時輕震', async () => {
    renderEntry();
    await startRecording();
    haptics.tapFeedback.mockClear();

    click(copy.pause);
    click(copy.resume);

    expect(haptics.tapFeedback).toHaveBeenCalledTimes(2);
  });

  it('FR-SND-03 按下開始時其他 App 正在播音樂：這次紀錄不播運動音樂', async () => {
    audio.isOtherPlaying = true;
    renderEntry();
    await startRecording();

    expect(screen.getByRole('timer')).toBeInTheDocument();
    expect(lastBgmTrack()).toBeNull();
  });

  it('FR-SND-03 沒有其他 App 在播放：照常播運動音樂', async () => {
    renderEntry();
    await startRecording();

    expect(lastBgmTrack()).toBe('workout');
  });
});

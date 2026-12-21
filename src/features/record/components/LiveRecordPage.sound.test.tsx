import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setMusicEnabled } from '@/lib/soundPrefs';
import { zhTW } from '@/locales/zh-TW';
import { flushAudio, installFakeAudio, uninstallFakeAudio, type FakeAudio } from '@/test/fakeAudio';

import { LiveRecordPage } from './LiveRecordPage';

vi.mock('@/features/user', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useAuth: () => ({ user: { id: 'user-1' } }),
}));
// GPS 模式用不會送出定位點的假來源
vi.mock('../geo/getLocationSource', async () => {
  const { fakeLocationSource } = await import('../geo/fakeLocationSource');
  return { getLocationSource: () => fakeLocationSource().source };
});

const copy = zhTW.workout;
const MINUTE = 60_000;

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const advance = (ms: number) =>
  act(async () => {
    vi.advanceTimersByTime(ms);
    await flushAudio();
  });

// 進到計時頁並按下開始；gps 'off' 是只計時
async function startWorkout(gps: 'off' | 'stable') {
  const router = createMemoryRouter(
    [
      { path: '/workout/live/:activityType', element: <LiveRecordPage /> },
      { path: '/', element: <p>首頁內容</p> },
      { path: '/record/new', element: <p>建立紀錄頁</p> },
    ],
    { initialEntries: [{ pathname: '/workout/live/run', state: { gps } }] },
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  click(zhTW.home.start);
  return router;
}

// 倒數 3、2、1、START 各 1 秒，每秒更新一次畫面
async function countDown() {
  for (let i = 0; i < 4; i += 1) await advance(1000);
}

let audio: FakeAudio;

beforeEach(() => {
  vi.useFakeTimers();
  setMusicEnabled(true);
  audio = installFakeAudio();
});

afterEach(() => {
  uninstallFakeAudio();
  localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('運動音樂', () => {
  it.each([
    ['GPS 紀錄', 'stable'],
    ['只計時', 'off'],
  ] as const)('AC-SND-05 %s：暫停時音樂停止，繼續後從停止的地方接續', async (_, gps) => {
    await startWorkout(gps);
    // 倒數中還沒有音樂
    await advance(1000);
    expect(audio.played('workout')).toHaveLength(0);

    await countDown();
    expect(audio.isPlaying('workout')).toBe(true);

    audio.now = 12;
    click(copy.pause);
    await advance(0);
    expect(audio.isPlaying('workout')).toBe(false);

    audio.now = 50;
    click(copy.resume);
    await advance(0);
    expect(audio.sources.at(-1)).toMatchObject({
      url: '/sounds/02-workout.m4a',
      offsetSec: 12,
      isStopped: false,
    });
  });

  it('FR-SND-05 只計時結算後離開計時頁，音樂淡出', async () => {
    const router = await startWorkout('off');
    await countDown();
    await advance(10 * MINUTE);

    click(copy.finish);
    fireEvent.click(screen.getByRole('button', { name: copy.settle, hidden: true }));
    await advance(0);
    expect(router.state.location.pathname).toBe('/record/new');
    expect(audio.gains[0]?.ramps).toHaveLength(1);
    await advance(1000);
    expect(audio.isPlaying('workout')).toBe(false);
  });

  it('AC-SND-04 背景音樂關閉時，紀錄中沒有音樂，也沒有下載音樂檔', async () => {
    setMusicEnabled(false);
    await startWorkout('stable');
    await countDown();

    expect(audio.sources.filter((source) => source.url.endsWith('.m4a'))).toHaveLength(0);
    expect(audio.requests.filter((url) => url.endsWith('.m4a'))).toHaveLength(0);
  });
});

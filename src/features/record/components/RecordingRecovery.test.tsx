import { act, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/apiError';
import { zhTW } from '@/locales/zh-TW';
import { gpsTrackSchema } from '@/types/api/activities';

import { recordingApi } from '../api';
import { recordingStore } from '../store';
import type { RecordingMeta } from '../types';
import { RecordingRecovery } from './RecordingRecovery';

// 目前登入者（暫存只處理自己的紀錄）
const USER_ID = 'user-1';
vi.mock('@/features/user', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useAuth: () => ({ user: { id: USER_ID } }),
}));

const T0 = Date.UTC(2026, 11, 13, 0, 0, 0);
const MIN = 60_000;
const CREATED = {
  activityId: 'x',
  version: 1,
  kcal: 1,
  brokenRecords: [],
  badges: [],
  coins: { items: [], isTooOld: false },
};

const meta = (id: string, status: RecordingMeta['status'], userId = USER_ID): RecordingMeta => ({
  id,
  userId,
  type: 'run',
  startedAt: T0,
  pauses: [],
  pausedAt: null,
  status,
  endedAt: status === 'ended' ? T0 + 20 * MIN : null,
  endReason: status === 'ended' ? 'manual' : null,
});
const point = (t: number) => ({
  t,
  lat: 25,
  lon: 121,
  altM: null,
  hAccM: 5,
  vAccM: null,
  speedMps: null,
});

async function seed(item: RecordingMeta) {
  await recordingStore.save(item);
  await recordingStore.appendChunk(item.id, 0, [point(T0), point(T0 + 20 * MIN)]);
}

function renderApp() {
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <>
            <RecordingRecovery />
            <p>頁面</p>
          </>
        ),
      },
    ],
    { initialEntries: ['/'] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const flush = () => act(async () => void (await new Promise((done) => setTimeout(done, 0))));

beforeEach(async () => {
  for (const item of await recordingStore.list()) await recordingStore.remove(item.id);
});
afterEach(() => vi.restoreAllMocks());

describe('App 啟動時處理手機暫存', () => {
  it('AC-REC-26 上傳失敗的紀錄：提示「有 1 筆紀錄尚未上傳」並自動重送，成功後才刪除暫存', async () => {
    await seed(meta('a', 'ended'));
    let resolve: (value: typeof CREATED) => void = () => undefined;
    const upload = vi.spyOn(recordingApi, 'uploadGpsActivity').mockReturnValue(
      new Promise((done) => {
        resolve = done;
      }),
    );

    renderApp();
    await flush();

    expect(screen.getByRole('status')).toHaveTextContent(zhTW.workout.pendingUploads(1));
    expect(upload).toHaveBeenCalledTimes(1);
    expect(upload.mock.calls[0][0].id).toBe('a');
    expect(await recordingStore.list()).toHaveLength(1);

    await act(async () => resolve(CREATED));
    await flush();
    expect(await recordingStore.list()).toEqual([]);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('AC-REC-26 暫存的定位點時間倒退時，重送的軌跡符合後端格式並上傳成功', async () => {
    await recordingStore.save(meta('a', 'ended'));
    await recordingStore.appendChunk('a', 0, [point(T0), point(T0 + 2 * MIN), point(T0 + MIN)]);
    await recordingStore.appendChunk('a', 3, [point(T0 + 20 * MIN)]);
    const upload = vi
      .spyOn(recordingApi, 'uploadGpsActivity')
      .mockImplementation(async ({ track }) => {
        if (!gpsTrackSchema.safeParse(track).success) throw new ApiError(400, 'invalid_request');
        return CREATED;
      });

    renderApp();
    await flush();

    expect(upload.mock.calls[0][0].track.t).toEqual([T0, T0 + MIN, T0 + 2 * MIN, T0 + 20 * MIN]);
    expect(await recordingStore.list()).toEqual([]);
  });

  it('重送仍失敗時保留暫存並可再試', async () => {
    await seed(meta('a', 'ended'));
    vi.spyOn(recordingApi, 'uploadGpsActivity').mockRejectedValue(new ApiError(0, 'network'));

    renderApp();
    await flush();

    expect(screen.getByRole('status')).toHaveTextContent(zhTW.workout.pendingUploads(1));
    expect(screen.getByRole('button', { name: zhTW.state.retry })).toBeInTheDocument();
    expect(await recordingStore.list()).toHaveLength(1);
  });

  it('伺服器回未滿 10 分鐘時刪除暫存，不再重送', async () => {
    await seed(meta('a', 'ended'));
    vi.spyOn(recordingApi, 'uploadGpsActivity').mockRejectedValue(
      new ApiError(422, 'duration_too_short'),
    );

    renderApp();
    await flush();

    expect(await recordingStore.list()).toEqual([]);
  });

  it('伺服器回 not_found 時刪除暫存，不再重送', async () => {
    await seed(meta('a', 'ended'));
    vi.spyOn(recordingApi, 'uploadGpsActivity').mockRejectedValue(new ApiError(404, 'not_found'));

    renderApp();
    await flush();

    expect(await recordingStore.list()).toEqual([]);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('同一台裝置換帳號：別人的暫存不上傳、不恢復，也不刪除', async () => {
    await seed(meta('a', 'ended', 'someone-else'));
    await seed(meta('b', 'recording', 'someone-else'));
    const upload = vi.spyOn(recordingApi, 'uploadGpsActivity');

    const router = renderApp();
    await flush();

    expect(upload).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe('/');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(await recordingStore.list()).toHaveLength(2);
  });

  it('還在紀錄中的暫存：回到計時頁恢復', async () => {
    await seed(meta('b', 'recording'));
    const upload = vi.spyOn(recordingApi, 'uploadGpsActivity');

    const router = renderApp();
    await flush();

    expect(router.state.location.pathname).toBe('/workout/live/run');
    expect(router.state.location.state).toEqual({ gps: 'stable', resumeId: 'b' });
    expect(upload).not.toHaveBeenCalled();
  });
});

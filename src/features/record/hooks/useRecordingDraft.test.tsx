import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/apiError';

import { recordingApi } from '../api';
import type { GeoFix } from '../geo/locationSource';
import { createDraft, discardDraft, endMeta, uploadDraft } from '../recordingDraft';
import { recordingStore } from '../store';
import type { RecordingMeta } from '../types';
import { SAVE_INTERVAL_MS, useRecordingDraft } from './useRecordingDraft';

const T0 = Date.UTC(2026, 11, 13, 0, 0, 0);
const MIN = 60_000;
const point = (t: number): GeoFix => ({
  t,
  lat: 25 + (t - T0) / 1e9,
  lon: 121.5,
  altM: null,
  hAccM: 5,
  vAccM: null,
  speedMps: null,
});
const CREATED = {
  activityId: 'x',
  version: 1,
  kcal: 200,
  brokenRecords: [],
  badges: [],
  coins: { items: [], isTooOld: false },
};

beforeEach(async () => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  for (const meta of await recordingStore.list()) await recordingStore.remove(meta.id);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function endedDraft(minutes: number) {
  const meta = await createDraft('run', T0, 'user-1');
  await recordingStore.appendChunk(meta.id, 0, [point(T0), point(T0 + minutes * MIN)]);
  const ended = endMeta(meta, T0 + minutes * MIN, 'manual');
  await recordingStore.save(ended);
  return ended;
}

describe('手機暫存與上傳', () => {
  it('開始時以 crypto.randomUUID() 產生 id 並呼叫 navigator.storage.persist()', async () => {
    const persist = vi.fn().mockResolvedValue(true);
    vi.stubGlobal('navigator', { ...navigator, storage: { persist } });
    const meta = await createDraft('walk', T0, 'user-1');

    expect(meta.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(persist).toHaveBeenCalled();
    expect((await recordingStore.load(meta.id))?.meta.status).toBe('recording');
    vi.unstubAllGlobals();
  });

  it('AC-REC-07 放棄只刪除手機暫存，不送出任何請求', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const upload = vi.spyOn(recordingApi, 'uploadGpsActivity');
    const meta = await createDraft('run', T0, 'user-1');

    await discardDraft(meta.id);

    expect(await recordingStore.load(meta.id)).toBeNull();
    expect(upload).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('上傳成功後才刪除暫存', async () => {
    const meta = await endedDraft(20);
    let resolve: (value: typeof CREATED) => void = () => undefined;
    vi.spyOn(recordingApi, 'uploadGpsActivity').mockReturnValue(
      new Promise((done) => {
        resolve = done;
      }),
    );

    const pending = uploadDraft(meta.id);
    await Promise.resolve();
    expect(await recordingStore.load(meta.id)).not.toBeNull();
    resolve(CREATED);
    await pending;
    expect(await recordingStore.load(meta.id)).toBeNull();
  });

  it('AC-REC-24 上傳失敗保留暫存，重送時用同一個 id', async () => {
    const meta = await endedDraft(20);
    const upload = vi
      .spyOn(recordingApi, 'uploadGpsActivity')
      .mockRejectedValueOnce(new ApiError(0, 'network'))
      .mockResolvedValueOnce(CREATED);

    await expect(uploadDraft(meta.id)).rejects.toThrow();
    expect(await recordingStore.load(meta.id)).not.toBeNull();
    await uploadDraft(meta.id);

    expect(upload).toHaveBeenCalledTimes(2);
    expect(upload.mock.calls[0][0].id).toBe(meta.id);
    expect(upload.mock.calls[1][0].id).toBe(meta.id);
    expect(upload.mock.calls[0][0]).toMatchObject({ endReason: 'manual', endedAt: T0 + 20 * MIN });
  });

  it('結束時進行中的暫停收在結束時間', () => {
    const meta: RecordingMeta = {
      id: 'a',
      userId: 'user-1',
      type: 'run',
      startedAt: T0,
      pauses: [{ from: T0 + MIN, to: T0 + 2 * MIN }],
      pausedAt: T0 + 5 * MIN,
      status: 'recording',
      endedAt: null,
      endReason: null,
    };
    expect(endMeta(meta, T0 + 9 * MIN, 'max_duration').pauses).toEqual([
      { from: T0 + MIN, to: T0 + 2 * MIN },
      { from: T0 + 5 * MIN, to: T0 + 9 * MIN },
    ]);
  });
});

describe('useRecordingDraft', () => {
  it('AC-REC-27 紀錄 20 分鐘後分頁被關閉，暫存遺失的軌跡不超過最後 30 秒', async () => {
    const meta = await createDraft('run', T0, 'user-1');
    const points: GeoFix[] = [];
    const { rerender, unmount } = renderHook((props) => useRecordingDraft(props), {
      initialProps: { meta, points: [...points] },
    });

    // 每秒一點，紀錄 20 分 20 秒
    for (let s = 0; s <= 20 * 60 + 20; s += 1) {
      points.push(point(T0 + s * 1000));
      rerender({ meta, points: [...points] });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
    }
    // 分頁被系統關閉：沒有機會再存
    unmount();

    const stored = await recordingStore.load(meta.id);
    const lastSaved = stored?.points.at(-1)?.t ?? 0;
    const lastRecorded = points.at(-1)?.t ?? 0;
    expect(lastRecorded - lastSaved).toBeLessThanOrEqual(SAVE_INTERVAL_MS);
    expect(stored?.points.map((p) => p.t)).toEqual(
      points.slice(0, stored?.points.length).map((p) => p.t),
    );
  });

  it('切到背景時立刻存一段', async () => {
    const meta = await createDraft('run', T0, 'user-1');
    const points = [point(T0), point(T0 + 1000)];
    renderHook(() => useRecordingDraft({ meta, points }));

    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });

    expect((await recordingStore.load(meta.id))?.points).toHaveLength(2);
  });

  it('頁面被凍結、計時器不跑時，收到新定位點且距上次存檔滿 30 秒就存一段', async () => {
    const meta = await createDraft('run', T0, 'user-1');
    const points = [point(T0)];
    const { rerender } = renderHook((props) => useRecordingDraft(props), {
      initialProps: { meta, points: [...points] },
    });

    // 未滿 30 秒：不存
    vi.setSystemTime(T0 + SAVE_INTERVAL_MS - 1000);
    points.push(point(T0 + SAVE_INTERVAL_MS - 1000));
    rerender({ meta, points: [...points] });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(await recordingStore.load(meta.id)).toMatchObject({ points: [] });

    // 只有時間過去，計時器沒有觸發
    vi.setSystemTime(T0 + SAVE_INTERVAL_MS);
    points.push(point(T0 + SAVE_INTERVAL_MS));
    rerender({ meta, points: [...points] });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect((await recordingStore.load(meta.id))?.points).toHaveLength(3);
  });

  it('NFR-REC-04 存檔失敗改用記憶體版時，從第一個點整筆重寫，上傳資料仍完整', async () => {
    const meta = await createDraft('run', T0, 'user-1');
    const points = [point(T0), point(T0 + 1000)];
    const { rerender, result } = renderHook((props) => useRecordingDraft(props), {
      initialProps: { meta, points: [...points] },
    });
    await act(() => result.current.flush());

    // 前兩點已存在原本的暫存；下一次寫入失敗，改用記憶體版
    vi.spyOn(recordingStore, 'appendChunk').mockRejectedValueOnce(new Error('QuotaExceededError'));
    points.push(point(T0 + 2000));
    rerender({ meta, points: [...points] });
    await act(() => result.current.flush());

    const stored = await recordingStore.load(meta.id);
    expect(stored?.meta.id).toBe(meta.id);
    expect(stored?.points.map((p) => p.t)).toEqual(points.map((p) => p.t));
  });
});

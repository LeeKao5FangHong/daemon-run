import { describe, expect, it } from 'vitest';

import type { GeoFix } from '../geo/locationSource';
import type { RecordingMeta } from '../types';
import { memoryRecordingStore } from './memoryRecordingStore';

const META: RecordingMeta = {
  id: 'a',
  userId: 'user-1',
  type: 'run',
  startedAt: 0,
  pauses: [],
  pausedAt: null,
  status: 'recording',
  endedAt: null,
  endReason: null,
};
const point = (t: number): GeoFix => ({
  t,
  lat: 25,
  lon: 121,
  altM: null,
  hAccM: 5,
  vAccM: null,
  speedMps: null,
});

describe('記憶體版 RecordingStore', () => {
  it('分段新增的定位點依段號接回，meta 可覆寫', async () => {
    const store = memoryRecordingStore();
    await store.save(META);
    await store.appendChunk('a', 1, [point(3)]);
    await store.appendChunk('a', 0, [point(1), point(2)]);
    await store.save({ ...META, status: 'ended', endedAt: 5, endReason: 'manual' });

    const loaded = await store.load('a');
    expect(loaded?.points.map((p) => p.t)).toEqual([1, 2, 3]);
    expect(loaded?.meta.status).toBe('ended');
    expect(await store.list()).toHaveLength(1);
  });

  it('刪除後讀不到', async () => {
    const store = memoryRecordingStore();
    await store.save(META);
    await store.appendChunk('a', 0, [point(1)]);
    await store.remove('a');
    expect(await store.load('a')).toBeNull();
    expect(await store.list()).toEqual([]);
  });
});

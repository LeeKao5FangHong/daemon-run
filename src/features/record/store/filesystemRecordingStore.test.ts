import { describe, expect, it } from 'vitest';

import type { GeoFix } from '../geo/locationSource';
import type { RecordingMeta } from '../types';
import { filesystemRecordingStore, type RecordingFilesystem } from './filesystemRecordingStore';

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

const missing = () => Promise.reject(new Error('File does not exist'));

// 只模擬用到的四個方法：路徑對應檔案內容，資料夾由路徑推得
function fakeFilesystem() {
  const files = new Map<string, string>();
  const fs: RecordingFilesystem = {
    writeFile: async ({ path, data }) => {
      files.set(path, String(data));
      return { uri: path };
    },
    readFile: async ({ path }) => {
      const data = files.get(path);
      return data === undefined ? missing() : { data };
    },
    readdir: async ({ path }) => {
      const prefix = `${path}/`;
      const names = new Set(
        [...files.keys()]
          .filter((key) => key.startsWith(prefix))
          .map((key) => key.slice(prefix.length).split('/')[0] ?? ''),
      );
      if (names.size === 0) return missing();
      return {
        files: [...names].map((name) => ({
          name,
          type: 'file' as const,
          size: 0,
          ctime: 0,
          mtime: 0,
          uri: `${prefix}${name}`,
        })),
      };
    },
    rmdir: async ({ path }) => {
      const prefix = `${path}/`;
      const keys = [...files.keys()].filter((key) => key.startsWith(prefix));
      if (keys.length === 0) return missing();
      keys.forEach((key) => files.delete(key));
    },
  };
  return { fs, files };
}

describe('App 的手機暫存（檔案版 RecordingStore，#238）', () => {
  it('meta 與每段定位點各存一個檔，讀回時依段號接回，meta 可覆寫', async () => {
    const { fs, files } = fakeFilesystem();
    const store = filesystemRecordingStore(fs);
    await store.save(META);
    await store.appendChunk('a', 10, [point(3)]);
    await store.appendChunk('a', 0, [point(1), point(2)]);
    await store.save({ ...META, status: 'ended', endedAt: 5, endReason: 'manual' });

    expect([...files.keys()].toSorted()).toEqual([
      'recordings/a/0.json',
      'recordings/a/10.json',
      'recordings/a/meta.json',
    ]);
    const loaded = await store.load('a');
    expect(loaded?.points.map((p) => p.t)).toEqual([1, 2, 3]);
    expect(loaded?.meta.status).toBe('ended');
  });

  it('list 列出每筆紀錄的 meta；沒有任何紀錄時是空的', async () => {
    const { fs } = fakeFilesystem();
    const store = filesystemRecordingStore(fs);
    expect(await store.list()).toEqual([]);

    await store.save(META);
    await store.save({ ...META, id: 'b' });
    expect((await store.list()).map((meta) => meta.id).toSorted()).toEqual(['a', 'b']);
  });

  it('刪除後讀不到；刪除不存在的紀錄不出錯', async () => {
    const { fs } = fakeFilesystem();
    const store = filesystemRecordingStore(fs);
    await store.save(META);
    await store.appendChunk('a', 0, [point(1)]);
    await store.remove('a');
    await store.remove('not-exist');

    expect(await store.load('a')).toBeNull();
    expect(await store.list()).toEqual([]);
  });

  it('寫到一半壞掉的段當作沒有，其他段照常讀回', async () => {
    const { fs, files } = fakeFilesystem();
    const store = filesystemRecordingStore(fs);
    await store.save(META);
    await store.appendChunk('a', 0, [point(1)]);
    files.set('recordings/a/1.json', '[{"t":2');

    expect((await store.load('a'))?.points.map((p) => p.t)).toEqual([1]);
  });

  it('寫入失敗時丟出錯誤，讓呼叫端改用記憶體版', async () => {
    const { fs } = fakeFilesystem();
    const store = filesystemRecordingStore({
      ...fs,
      writeFile: () => Promise.reject(new Error('No space left')),
    });

    await expect(store.save(META)).rejects.toThrow('No space left');
  });
});

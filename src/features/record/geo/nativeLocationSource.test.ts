import type { CallbackError, Location } from '@capacitor-community/background-geolocation';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import { createNativeLocationSource, toFix } from './nativeLocationSource';

type Callback = (location?: Location, error?: CallbackError) => void;

const plugin = vi.hoisted(() => ({
  addWatcher: vi.fn<(options: unknown, callback: Callback) => Promise<string>>(),
  removeWatcher: vi.fn(async () => undefined),
  openSettings: vi.fn(async () => undefined),
}));

vi.mock('@capacitor/core', () => ({ registerPlugin: () => plugin }));

const LOCATION: Location = {
  latitude: 25.0339,
  longitude: 121.5645,
  accuracy: 5,
  altitude: 12,
  altitudeAccuracy: 3,
  simulated: false,
  bearing: null,
  speed: 2.5,
  time: 1_700_000_000_000,
};

// 讓 addWatcher 回傳的 Promise 與其後的 then 執行完
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

let callback: Callback = () => undefined;

beforeEach(() => {
  vi.clearAllMocks();
  plugin.addWatcher.mockImplementation(async (_options, next) => {
    callback = next;
    return 'watcher-1';
  });
});

describe('App 的定位來源（#241）', () => {
  it('把 plugin 的定位點轉成 GeoFix；沒有時間時用收到的時間，速度 NaN 視為 null', () => {
    expect(toFix(LOCATION, 0)).toEqual({
      t: 1_700_000_000_000,
      lat: 25.0339,
      lon: 121.5645,
      altM: 12,
      hAccM: 5,
      vAccM: 3,
      speedMps: 2.5,
    });
    expect(toFix({ ...LOCATION, time: null, speed: Number.NaN }, 42)).toMatchObject({
      t: 42,
      speedMps: null,
    });
  });

  it('定位頁只在前景定位並詢問權限', async () => {
    createNativeLocationSource({ keepInBackground: false }).watch(vi.fn(), vi.fn());
    await flush();

    expect(plugin.addWatcher).toHaveBeenCalledWith(
      { requestPermissions: true, stale: false },
      expect.any(Function),
    );
  });

  it('紀錄中在背景繼續定位、顯示常駐通知，且不再詢問權限（避免 iOS 改要「永遠允許」）', async () => {
    createNativeLocationSource({ keepInBackground: true }).watch(vi.fn(), vi.fn());
    await flush();

    expect(plugin.addWatcher).toHaveBeenCalledWith(
      {
        backgroundTitle: zhTW.workout.backgroundTitle,
        backgroundMessage: zhTW.workout.backgroundMessage,
        requestPermissions: false,
        stale: false,
      },
      expect.any(Function),
    );
  });

  it('收到定位點時回報，權限被拒回報 denied，其他錯誤回報 unavailable', async () => {
    const onFix = vi.fn();
    const onError = vi.fn();
    createNativeLocationSource({ keepInBackground: true }).watch(onFix, onError);
    await flush();

    callback(LOCATION);
    callback(undefined, Object.assign(new Error('denied'), { code: 'NOT_AUTHORIZED' }));
    callback(undefined, new Error('boom'));

    expect(onFix).toHaveBeenCalledWith(expect.objectContaining({ lat: 25.0339, lon: 121.5645 }));
    expect(onError.mock.calls).toEqual([['denied'], ['unavailable']]);
  });

  it('停止後移除 watcher，之後收到的定位點不再回報', async () => {
    const onFix = vi.fn();
    const stop = createNativeLocationSource({ keepInBackground: true }).watch(onFix, vi.fn());
    await flush();

    stop();
    callback(LOCATION);

    expect(plugin.removeWatcher).toHaveBeenCalledWith({ id: 'watcher-1' });
    expect(onFix).not.toHaveBeenCalled();
  });

  it('還沒拿到 watcher id 就停止時，拿到後立刻移除', async () => {
    const stop = createNativeLocationSource({ keepInBackground: true }).watch(vi.fn(), vi.fn());
    stop();
    await flush();

    expect(plugin.removeWatcher).toHaveBeenCalledWith({ id: 'watcher-1' });
  });
});

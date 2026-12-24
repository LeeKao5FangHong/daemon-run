import { isNativeApp } from '@/lib/platform';

import { browserLocationSource } from './browserLocationSource';
import { gpxReplaySource } from './gpxReplaySource';
import type { LocationSource } from './locationSource';
import { createNativeLocationSource } from './nativeLocationSource';

// GPX 重播只在開發與 Demo 環境開放（VITE_ENABLE_GPS_REPLAY=true），正式版不會載入檔案
const isReplayEnabled = import.meta.env.DEV || import.meta.env.VITE_ENABLE_GPS_REPLAY === 'true';

const REPLAY_FILES = import.meta.glob<string>('./replay/*.gpx', {
  query: '?raw',
  import: 'default',
});

type ReplayRequest = { name: string; speed: number };

const STORAGE_KEY = 'daemon-run:gps-replay';

// 網址的 ?replay=<檔名>&speed=<倍數> 指定重播檔與速度，例如 /workout/gps?replay=sample-run&speed=10。
// 定位、選運動、計時是不同頁面，參數記在 sessionStorage 跟著走；?replay=off 取消
export function getReplayRequest(search: string): ReplayRequest | null {
  if (!isReplayEnabled) return null;
  const params = new URLSearchParams(search);
  const name = params.get('replay');
  try {
    if (name === 'off') {
      sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    if (name) {
      const speed = Number(params.get('speed') ?? '1');
      const request = { name, speed: Number.isFinite(speed) && speed > 0 ? speed : 1 };
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(request));
      return request;
    }
    const saved = sessionStorage.getItem(STORAGE_KEY);
    return saved ? (JSON.parse(saved) as ReplayRequest) : null;
  } catch {
    return null;
  }
}

type LocationSourceOptions = {
  // 紀錄中為 true：App 鎖螢幕後繼續定位（#241）；網頁版沒有作用
  keepInBackground?: boolean;
};

// 實際定位：App 用背景定位 plugin，網頁用瀏覽器的 watchPosition
function deviceSource(keepInBackground: boolean): LocationSource {
  return isNativeApp() ? createNativeLocationSource({ keepInBackground }) : browserLocationSource;
}

// 依網址決定定位來源：有重播參數時讀對應的 GPX，否則用裝置定位
export function getLocationSource(
  search: string,
  { keepInBackground = false }: LocationSourceOptions = {},
): LocationSource {
  const replay = getReplayRequest(search);
  if (!replay) return deviceSource(keepInBackground);
  const load = REPLAY_FILES[`./replay/${replay.name}.gpx`];
  if (!load) return deviceSource(keepInBackground);
  return {
    watch(onFix, onError) {
      let stop: (() => void) | null = null;
      let isStopped = false;
      void load().then((text) => {
        if (!isStopped) stop = gpxReplaySource(text, replay.speed).watch(onFix, onError);
      });
      return () => {
        isStopped = true;
        stop?.();
      };
    },
  };
}

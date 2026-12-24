import type {
  BackgroundGeolocationPlugin,
  CallbackError,
  Location,
  WatcherOptions,
} from '@capacitor-community/background-geolocation';
import { registerPlugin } from '@capacitor/core';

import { zhTW } from '@/locales/zh-TW';

import type { GeoFix, LocationError, LocationSource } from './locationSource';

const BackgroundGeolocation = registerPlugin<BackgroundGeolocationPlugin>('BackgroundGeolocation');

export function toFix(location: Location, receivedAt: number): GeoFix {
  return {
    t: location.time ?? receivedAt,
    lat: location.latitude,
    lon: location.longitude,
    altM: location.altitude,
    hAccM: location.accuracy,
    vAccM: location.altitudeAccuracy,
    speedMps: location.speed === null || Number.isNaN(location.speed) ? null : location.speed,
  };
}

function toLocationError(error: CallbackError | undefined): LocationError {
  return error?.code === 'NOT_AUTHORIZED' ? 'denied' : 'unavailable';
}

type NativeLocationOptions = {
  // 紀錄中才開：鎖螢幕、切到其他 App 時繼續定位，Android 會顯示常駐通知
  keepInBackground: boolean;
};

// App 的定位來源（#241 技術驗證）：背景定位 plugin。
// iOS 的 plugin 開背景模式時，若權限還沒決定會改要「永遠允許」，已允許「使用 App 期間」時也會再要一次。
// 所以權限只在定位頁（前景）詢問；紀錄中不詢問，沿用「使用 App 期間」的權限在背景繼續定位
export function createNativeLocationSource({
  keepInBackground,
}: NativeLocationOptions): LocationSource {
  const options: WatcherOptions = keepInBackground
    ? {
        backgroundTitle: zhTW.workout.backgroundTitle,
        backgroundMessage: zhTW.workout.backgroundMessage,
        requestPermissions: false,
        stale: false,
      }
    : { requestPermissions: true, stale: false };

  return {
    watch(onFix, onError) {
      let watcherId: string | null = null;
      let isStopped = false;
      BackgroundGeolocation.addWatcher(options, (location, error) => {
        if (isStopped) return;
        if (error) onError(toLocationError(error));
        else if (location) onFix(toFix(location, Date.now()));
      }).then(
        (id) => {
          // 還沒拿到 id 就已經停止：拿到後立刻移除，避免背景定位與常駐通知留著
          if (isStopped) void BackgroundGeolocation.removeWatcher({ id });
          else watcherId = id;
        },
        (error: CallbackError) => {
          if (!isStopped) onError(toLocationError(error));
        },
      );
      return () => {
        isStopped = true;
        if (watcherId) void BackgroundGeolocation.removeWatcher({ id: watcherId });
      };
    },
  };
}

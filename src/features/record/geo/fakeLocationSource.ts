import type { GeoFix, LocationError, LocationSource } from './locationSource';

// 測試用的定位來源：由測試呼叫 emit／fail 送出定位點或錯誤
export function fakeLocationSource() {
  let listener: { onFix: (fix: GeoFix) => void; onError: (error: LocationError) => void } | null =
    null;
  const source: LocationSource = {
    watch(onFix, onError) {
      listener = { onFix, onError };
      return () => {
        listener = null;
      };
    },
  };
  return {
    source,
    isWatching: () => listener !== null,
    emit: (fix: GeoFix) => listener?.onFix(fix),
    fail: (error: LocationError) => listener?.onError(error),
  };
}

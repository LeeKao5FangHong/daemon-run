import type { GeoFix, LocationSource } from './locationSource';

function toFix(position: GeolocationPosition): GeoFix {
  const { coords } = position;
  return {
    t: position.timestamp,
    lat: coords.latitude,
    lon: coords.longitude,
    altM: coords.altitude,
    hAccM: coords.accuracy,
    vAccM: coords.altitudeAccuracy,
    // 部分瀏覽器靜止時回 NaN
    speedMps: coords.speed === null || Number.isNaN(coords.speed) ? null : coords.speed,
  };
}

// 正式使用的定位來源：瀏覽器的 watchPosition
export const browserLocationSource: LocationSource = {
  watch(onFix, onError) {
    if (!('geolocation' in navigator)) {
      onError('unavailable');
      return () => undefined;
    }
    const id = navigator.geolocation.watchPosition(
      (position) => onFix(toFix(position)),
      (error) => onError(error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable'),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 30_000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  },
};

// 一個定位點。時間為 epoch ms，其餘為公制；裝置沒提供的欄位為 null（02-activity/README.md TrackPoint）
export type GeoFix = {
  t: number;
  lat: number;
  lon: number;
  altM: number | null;
  hAccM: number | null;
  vAccM: number | null;
  speedMps: number | null;
};

export type LocationError = 'denied' | 'unavailable';

// 定位來源（#82）：瀏覽器、GPX 重播、測試用假來源都實作這個介面。watch 回傳停止函式
export type LocationSource = {
  watch(onFix: (fix: GeoFix) => void, onError: (error: LocationError) => void): () => void;
};

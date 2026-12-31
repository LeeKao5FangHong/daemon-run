import type { GeoFix } from './geo/locationSource';

// 紀錄中的軌跡與即時數據（#82）。後端會重算距離與區段（FR-REC-18），這裡只供紀錄中顯示與閒置偵測
export type LiveTrack = {
  // 四捨五入後、要上傳的所有定位點
  points: GeoFix[];
  distanceM: number;
  // 裝置從未提供高度時為 null（FR-REC-08 顯示「—」）
  ascentM: number | null;
  // 計算距離的上一個點；null 代表下一點不和前面相連（暫停後、精度差之後）
  legEnd: GeoFix | null;
  // 爬升的參考高度
  altRef: number | null;
  // 閒置開始的時間（定位點的 t）；移動中為 null
  idleSince: number | null;
};

export type LimitResult =
  | { kind: 'ask' }
  | { kind: 'idle_auto'; endedAt: number }
  | { kind: 'max_duration'; endedAt: number };

// 02-activity/README.md「參數」
const IDLE_SPEED_MPS = 1.5 / 3.6;
const IDLE_ASK_MS = 30 * 60_000;
const IDLE_END_MS = 60 * 60_000;
export const MAX_DURATION_MS = 12 * 60 * 60_000;
export const POOR_ACCURACY_M = 50;
// 爬升門檻（FR-REC-25）：高度相對參考高度變化滿這個值才計入，與後端 ParamSet 的 ascentStepM 相同
const ASCENT_STEP_M = 10;
const EARTH_RADIUS_M = 6_371_008.8;

const round = (value: number | null, digits: number) =>
  value === null ? null : Number(value.toFixed(digits));
// 上傳 API 只收小於 1000 的精度與速度（#81 的 gpsTrackSchema）；基地台定位的誤差可能超過，
// 封頂在 999.9，這些點本來就精度不足（> 50 m）。負數是裝置表示「無效」，當作沒有提供
const MAX_ACCURACY_M = 999.9;
const capped = (value: number | null) =>
  value === null || value < 0 ? null : Math.min(value, MAX_ACCURACY_M);

// NFR-REC-06：經緯度 7 位小數，高度、精度 1 位，速度 2 位；時間取整數毫秒
export function roundFix(fix: GeoFix): GeoFix {
  return {
    t: Math.round(fix.t),
    lat: Number(fix.lat.toFixed(7)),
    lon: Number(fix.lon.toFixed(7)),
    altM: round(fix.altM, 1),
    hAccM: round(capped(fix.hAccM), 1),
    vAccM: round(capped(fix.vAccM), 1),
    speedMps: round(capped(fix.speedMps), 2),
  };
}

export function distanceBetween(a: GeoFix, b: GeoFix): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

export function emptyTrack(): LiveTrack {
  return { points: [], distanceM: 0, ascentM: null, legEnd: null, altRef: null, idleSince: null };
}

const isPoor = (fix: GeoFix) => fix.hAccM !== null && fix.hAccM > POOR_ACCURACY_M;

export function addFix(track: LiveTrack, raw: GeoFix): LiveTrack {
  const fix = roundFix(raw);
  const points = [...track.points, fix];

  const leg = track.legEnd;
  // 精度差，或晚到的舊定位點（時間比上一點早）：不計距離，下一點也不和它相連
  if (isPoor(fix) || (leg && fix.t < leg.t)) return { ...track, points, legEnd: null };

  const step = leg ? distanceBetween(leg, fix) : 0;

  // 速度：裝置提供的優先，否則由上一點推算
  let speed = fix.speedMps;
  if (speed === null && leg && fix.t > leg.t) speed = step / ((fix.t - leg.t) / 1000);
  let idleSince = track.idleSince;
  if (speed !== null) {
    if (speed >= IDLE_SPEED_MPS) idleSince = null;
    // 閒置從同一段的前一點算起；暫停或精度不足後的第一點沒有前一點，從這一點算起，
    // 暫停的時間不算閒置
    else idleSince ??= leg?.t ?? fix.t;
  }

  let { ascentM, altRef } = track;
  if (fix.altM !== null) {
    ascentM ??= 0;
    if (altRef === null || fix.altM < altRef) altRef = fix.altM;
    else if (fix.altM - altRef >= ASCENT_STEP_M) {
      ascentM += fix.altM - altRef;
      altRef = fix.altM;
    }
  }

  return { points, distanceM: track.distanceM + step, ascentM, altRef, legEnd: fix, idleSince };
}

// 暫停時呼叫：下一點不和前面相連（FR-REC-17），閒置與爬升參考高度重新計算（FR-REC-25）
export function startNewLeg(track: LiveTrack): LiveTrack {
  return { ...track, legEnd: null, idleSince: null, altRef: null };
}

// nowT 用 max(最後一點的 t, 現在時間)：重播加速時以 t 為準，收不到定位時也會到上限
export function checkLimits(track: LiveTrack, startedAt: number, nowT: number): LimitResult | null {
  if (nowT - startedAt >= MAX_DURATION_MS) {
    return { kind: 'max_duration', endedAt: startedAt + MAX_DURATION_MS };
  }
  if (track.idleSince === null) return null;
  const idleMs = nowT - track.idleSince;
  if (idleMs >= IDLE_END_MS) return { kind: 'idle_auto', endedAt: track.idleSince };
  if (idleMs >= IDLE_ASK_MS) return { kind: 'ask' };
  return null;
}

// 上傳用的欄式軌跡（shared/import-mapping.md）。手機偶爾會晚送較舊的定位點，後端只收時間不倒退的軌跡，
// 有一點不符合就整筆拒收，所以在這裡依時間排好；舊版存下的暫存重送時也會經過這裡
export function toUploadTrack(points: GeoFix[]) {
  const sorted = points.map(roundFix).toSorted((a, b) => a.t - b.t);
  return {
    t: sorted.map((point) => point.t),
    lat: sorted.map((point) => point.lat),
    lon: sorted.map((point) => point.lon),
    altM: sorted.map((point) => point.altM),
    hAccM: sorted.map((point) => point.hAccM),
    vAccM: sorted.map((point) => point.vAccM),
    speedMps: sorted.map((point) => point.speedMps),
  };
}

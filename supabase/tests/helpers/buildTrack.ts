// 測試用的假 GPS 軌跡（81-gps-upload-api design.md「測試」）：依各段速度產生固定、可重現的欄式軌跡。
// 單元測試與資料庫測試共用；不匯入任何會連網路的模組。
import type { Pause, TrackPoints } from '../../functions/_shared/compute.ts';
import { haversineM } from '../../functions/_shared/gpx.ts';

/** 同一條經線上移動 1 度的距離；球面上與緯度無關 */
const M_PER_DEG = haversineM(0, 0, 1, 0);

export interface TrackPart {
  /** 這段的秒數 */
  sec: number;
  /** 這段實際移動的速度；暫停、中斷期間也照這個速度移動 */
  kmh: number;
  /** 暫停：沒有定位點，並產生一段暫停時段 */
  pause?: boolean;
  /** 訊號中斷：中間沒有定位點，這段結尾補一點；不是暫停 */
  gap?: boolean;
  /** 這段定位點的水平精度，預設 5 公尺 */
  hAccM?: number;
  /** 這段累計爬升（公尺），平均分配到每一點 */
  altGainM?: number;
}

export interface BuildTrackOptions {
  startedAt: number;
  parts: TrackPart[];
  /** 兩點的間隔秒數，預設 1 秒 */
  stepSec?: number;
  /** 起點緯度與經度，預設台北 */
  lat?: number;
  lon?: number;
}

export interface BuiltTrack {
  track: TrackPoints;
  startedAt: number;
  /** 最後一個時間點（最後一段的結尾） */
  endedAt: number;
  pauses: Pause[];
}

/** 從 startedAt 起第一點，之後每 stepSec 一點，沿經線向北移動 */
export function buildTrack({
  startedAt,
  parts,
  stepSec = 1,
  lat: lat0 = 25.0339648,
  lon = 121.5644681,
}: BuildTrackOptions): BuiltTrack {
  const track: TrackPoints = {
    t: [],
    lat: [],
    lon: [],
    altM: [],
    hAccM: [],
    vAccM: [],
    speedMps: [],
  };
  const pauses: Pause[] = [];
  let t = startedAt;
  let lat = lat0;
  let alt = 10;
  const push = (hAccM: number, speedMps: number) => {
    track.t.push(t);
    track.lat.push(lat);
    track.lon.push(lon);
    track.altM.push(alt);
    track.hAccM.push(hAccM);
    track.vAccM.push(null);
    track.speedMps.push(speedMps);
  };
  push(5, 0);

  for (const part of parts) {
    const metersPerSec = part.kmh / 3.6;
    const altPerSec = (part.altGainM ?? 0) / part.sec;
    if (part.pause || part.gap) {
      if (part.pause) pauses.push({ from: t, to: t + part.sec * 1000 });
      t += part.sec * 1000;
      lat += (metersPerSec * part.sec) / M_PER_DEG;
      alt += altPerSec * part.sec;
      if (part.gap) push(part.hAccM ?? 5, metersPerSec);
      continue;
    }
    for (let s = stepSec; s <= part.sec; s += stepSec) {
      t += stepSec * 1000;
      lat += (metersPerSec * stepSec) / M_PER_DEG;
      alt += altPerSec * stepSec;
      push(part.hAccM ?? 5, metersPerSec);
    }
  }
  return { track, startedAt, endedAt: t, pauses };
}

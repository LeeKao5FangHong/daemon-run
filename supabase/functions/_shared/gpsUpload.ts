// GPS 即時紀錄上傳（81-gps-upload-api）：驗證、軌跡四捨五入與紀錄欄位摘要。
// 只用標準 TypeScript，不用 Deno 專屬 API，讓 Vitest 能直接 import。
import { MAX_RECORDING_SEC } from '../../../src/types/api/activities.ts';
import type { ActivityType, EndReason } from '../../../src/types/enums.ts';
import { buildSegments, type Params, type Pause, type TrackPoints } from './compute.ts';
import { EndpointError } from './errors.ts';

/** 上傳中與計算有關的欄位；時間為 epoch 毫秒 */
export interface GpsUploadInput {
  type: ActivityType;
  startedAt: number;
  endedAt: number;
  endReason: EndReason;
  pauses: Pause[];
  track: TrackPoints;
}

const byFrom = (a: Pause, b: Pause) => a.from - b.from || a.to - b.to;

/** 暫停的總毫秒數；呼叫端已確認不重疊 */
const pausedMs = (pauses: Pause[]) => pauses.reduce((sum, pause) => sum + pause.to - pause.from, 0);

/**
 * 驗證上傳的時間、暫停與結束原因（FR-REC-04、17、19、22）。請求 schema 已檢查軌跡欄長與時間順序。
 * 只有前端出錯才會發生的情況回傳 invalid_request；扣掉暫停未滿最短時長回傳 duration_too_short。
 */
export function validateGpsUpload(input: GpsUploadInput, params: Params): void {
  const { startedAt, endedAt } = input;
  if (endedAt <= startedAt) throw new EndpointError('invalid_request');
  // FR-REC-22：開始到結束最多 12 小時（含暫停），剛好 12 小時可以
  if (endedAt - startedAt > MAX_RECORDING_SEC * 1000) throw new EndpointError('invalid_request');

  // FR-REC-17：每段 from < to、在紀錄範圍內、彼此不重疊（首尾相接可以）
  const pauses = input.pauses.toSorted(byFrom);
  pauses.forEach((pause, i) => {
    if (pause.from >= pause.to || pause.from < startedAt || pause.to > endedAt) {
      throw new EndpointError('invalid_request');
    }
    if (i > 0 && pause.from < pauses[i - 1].to) throw new EndpointError('invalid_request');
  });

  // FR-REC-19：閒置自動結束時，結束時間為閒置開始，不晚於最後一個定位點
  if (input.endReason === 'idle_auto' && endedAt > input.track.t[input.track.t.length - 1]) {
    throw new EndpointError('invalid_request');
  }

  // FR-REC-04：暫停期間不計時，以扣掉暫停後的時間判斷
  if (endedAt - startedAt - pausedMs(pauses) < params.minDurationSec * 1000) {
    throw new EndpointError('duration_too_short');
  }
}

const roundTo = (digits: number) => {
  const factor = 10 ** digits;
  return (value: number) => Math.round(value * factor) / factor;
};
const nullable = (round: (value: number) => number) => (value: number | null) =>
  value === null ? null : round(value);

/** NFR-REC-06：經緯度 7 位小數，高度與精度 1 位，速度 2 位；null 保持 null */
export function roundGpsTrack(track: TrackPoints): TrackPoints {
  const r7 = roundTo(7);
  const r1 = nullable(roundTo(1));
  const r2 = nullable(roundTo(2));
  return {
    t: [...track.t],
    lat: track.lat.map(r7),
    lon: track.lon.map(r7),
    altM: track.altM.map(r1),
    hAccM: track.hAccM.map(r1),
    vAccM: track.vAccM.map(r1),
    speedMps: track.speedMps.map(r2),
  };
}

/** Activity 中由軌跡推得的欄位 */
export interface GpsTrackSummary {
  /** 開始到結束，含暫停 */
  elapsedSec: number;
  /** 扣掉暫停與閒置區段 */
  movingSec: number;
  distanceM: number;
  ascentM: number;
  descentM: number;
  avgSpeedMps: number;
  maxSpeedMps: number;
}

const round1 = roundTo(1);
const round3 = roundTo(3);

/**
 * 由軌跡算出紀錄欄位（design.md「紀錄欄位由計算區段推得」）。距離與移動時間用與熱量計算相同的區段
 * （buildSegments），所以不含暫停、signal_lost 與 idle_auto 結束後的點；爬升與下降另外走訪相鄰點。
 */
export function summarizeGpsTrack(input: GpsUploadInput, params: Params): GpsTrackSummary {
  const { startedAt, endedAt, pauses, track } = input;
  const segments = buildSegments(
    {
      activityId: '',
      type: input.type,
      source: 'web_gps',
      startedAt,
      endedAt,
      elapsedSec: (endedAt - startedAt) / 1000,
      movingSec: 0,
      distanceM: null,
      ascentM: null,
      weightKg: 0,
      track,
      pauses,
    },
    params,
  );

  let distanceM = 0;
  let movingSeconds = 0;
  let maxSegmentSpeedMps = 0;
  for (const segment of segments) {
    distanceM += segment.distanceM;
    if (segment.status !== 'idle') movingSeconds += segment.seconds;
    if (segment.status !== 'signal_lost') {
      maxSegmentSpeedMps = Math.max(maxSegmentSpeedMps, segment.avgSpeedMps);
    }
  }

  // 與計算相同的可用點：偵測訊號中斷時排除精度差的點，間隔過長的兩點不計高度差
  const signal = params.signalLost;
  const inRange = (t: number) => t >= startedAt && t <= endedAt;
  const inPause = (t: number) => pauses.some((pause) => t > pause.from && t < pause.to);
  const crossesPause = (from: number, to: number) =>
    pauses.some((pause) => pause.from < to && pause.to > from);
  let ascentM = 0;
  let descentM = 0;
  let maxPointSpeedMps: number | null = null;
  let previous = -1;
  for (let i = 0; i < track.t.length; i += 1) {
    const t = track.t[i];
    const hAccM = track.hAccM[i];
    if (!inRange(t) || (signal && hAccM !== null && hAccM > signal.hAccM)) continue;
    const speedMps = track.speedMps[i];
    if (speedMps !== null && !inPause(t)) {
      maxPointSpeedMps = Math.max(maxPointSpeedMps ?? 0, speedMps);
    }
    if (previous >= 0) {
      const from = track.t[previous];
      const gap = signal !== undefined && t - from >= signal.gapSec * 1000;
      const previousAlt = track.altM[previous];
      const alt = track.altM[i];
      if (!gap && !crossesPause(from, t) && previousAlt !== null && alt !== null) {
        if (alt > previousAlt) ascentM += alt - previousAlt;
        else descentM += previousAlt - alt;
      }
    }
    previous = i;
  }

  const movingSec = Math.round(movingSeconds);
  return {
    elapsedSec: Math.round((endedAt - startedAt) / 1000),
    movingSec,
    distanceM: round1(distanceM),
    ascentM: round1(ascentM),
    descentM: round1(descentM),
    avgSpeedMps: movingSeconds > 0 ? round3(distanceM / movingSeconds) : 0,
    maxSpeedMps: round3(maxPointSpeedMps ?? maxSegmentSpeedMps),
  };
}

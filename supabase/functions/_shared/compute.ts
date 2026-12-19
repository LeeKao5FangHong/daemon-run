// 熱量與努力值計算（29-kcal-effort-compute）：依 ParamSet 切 60 秒區段、查 MET 與強度係數、
// 爬升加成與每日軟上限。徽章規則仍是暫時實作（#38）。
// 只用標準 TypeScript，不用 Deno 專屬 API，讓 Vitest 能直接 import。
import type { ActivitySource, ActivityType, SegmentStatus } from '../../../src/types/enums.ts';
import { createElevationAccumulator } from './elevation.ts';
import { haversineM } from './gpx.ts';

/** 一個速度區間（含下限、不含上限；maxKmh 為 null 表示沒有上限） */
export interface SpeedBand {
  minKmh: number;
  maxKmh: number | null;
  met: number;
  coef: number;
}

/** internal.param_sets.params 的內容，鍵名與 supabase/seed.sql 相同 */
export interface Params {
  segmentSec: number;
  minDurationSec: number;
  speedBands: Record<ActivityType, SpeedBand[]>;
  ascentBonus: { perAscentM: number; effort: number };
  dailySoftCap: { threshold: number; overflowFactor: number };
  overSpeedKmh: Record<ActivityType, number>;
  idleSpeedKmh: number;
  idlePromptSec: number;
  idleAutoEndSec: number;
  /** GPS 訊號中斷門檻（FR-REC-18）；舊版本沒有這個鍵，不偵測中斷 */
  signalLost?: { gapSec: number; hAccM: number };
  /** GPS 即時紀錄的爬升門檻（FR-REC-25），公尺；舊版本沒有這個鍵，視為 0（逐點加總） */
  ascentStepM?: number;
  /** GPX 匯入的爬升門檻（FR-REC-25），公尺；舊版本沒有這個鍵，視為 0（逐點加總） */
  gpxAscentStepM?: number;
}

export interface ParamSet {
  version: string;
  params: Params;
}

/** 欄式軌跡，與 activity_tracks.points 相同；t 為 epoch 毫秒 */
export interface TrackPoints {
  t: number[];
  lat: number[];
  lon: number[];
  altM: (number | null)[];
  hAccM: (number | null)[];
  vAccM: (number | null)[];
  speedMps: (number | null)[];
}

/** 計算一筆紀錄需要的欄位；時間為 epoch 毫秒 */
export interface ComputeInput {
  activityId: string;
  type: ActivityType;
  source: ActivitySource;
  startedAt: number;
  endedAt: number;
  elapsedSec: number;
  movingSec: number;
  distanceM: number | null;
  ascentM: number | null;
  /** 紀錄當下的體重（FR-KCAL-05）；重算時沿用上一個快照的 weightKgUsed */
  weightKg: number;
  /** 手動紀錄為 null */
  track: TrackPoints | null;
  /** 暫停時段（FR-REC-17）；沒有暫停為空陣列。呼叫端負責驗證不重疊、在紀錄範圍內 */
  pauses: Pause[];
}

/** 暫停時段，epoch 毫秒 */
export interface Pause {
  from: number;
  to: number;
}

export interface DayContext {
  /** 當日在這筆之前已累計的努力值（effortFinal 的和），給每日軟上限用（FR-EFF-03） */
  dailyEffortBefore: number;
}

/** Segment 的全部欄位；coef、effort 只寫進 internal.segment_efforts */
export interface SegmentResult {
  idx: number;
  startT: number;
  endT: number;
  durationSec: number;
  distanceM: number;
  ascentM: number;
  avgSpeedMps: number;
  status: SegmentStatus;
  coef: number;
  effort: number;
}

/** EffortSnapshot 的全部計算欄位；努力值欄位只寫進 internal.snapshot_efforts */
export interface ComputationResult {
  paramsVersion: string;
  weightKgUsed: number;
  kcal: number;
  /** MET → 分鐘數 */
  kcalByMet: Record<string, number>;
  /** 各速度區間的熱量明細（FR-KCAL-07），依 speedBands 順序，只列有時間的區間 */
  kcalBreakdown: KcalBreakdownRow[];
  /** 強度係數 → 分鐘數 */
  intensityMinutes: Record<string, number>;
  segments: SegmentResult[];
  effortFromSegments: number;
  ascentBonus: number;
  effortRaw: number;
  dailyEffortBefore: number;
  effortFinal: number;
}

/** 熱量明細的一列；signal_lost 的時間併入最低區間 */
export interface KcalBreakdownRow {
  minKmh: number;
  maxKmh: number | null;
  met: number;
  durationSec: number;
  kcal: number;
}

export type ComputeActivity = (
  input: ComputeInput,
  paramSet: ParamSet,
  dayContext: DayContext,
) => ComputationResult;

/** 計算中的區段：時間用毫秒保留精確值，回傳前才四捨五入 */
export interface BuiltSegment {
  startT: number;
  endT: number;
  /** 精確秒數（可能有小數） */
  seconds: number;
  distanceM: number;
  ascentM: number;
  avgSpeedMps: number;
  status: SegmentStatus;
  /** 計入熱量與努力值時使用的速度區間；idle、over_speed 為 null */
  band: SpeedBand | null;
}

interface Span {
  from: number;
  to: number;
  lost: boolean;
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/** 只消除浮點運算的雜訊（例如 4.999999999 km/h），不影響真正的區間判斷 */
const cleanKmh = (kmh: number) => round(kmh, 6);

function bandsFor(params: Params, type: ActivityType): SpeedBand[] {
  const bands = params.speedBands[type];
  if (!bands || bands.length === 0) throw new Error(`ParamSet 沒有 ${type} 的速度區間`);
  return bands;
}

/** FR-KCAL-02：含下限、不含上限；maxKmh 為 null 表示沒有上限 */
function findBand(bands: SpeedBand[], kmh: number): SpeedBand {
  const band = bands.find(
    (candidate) => kmh >= candidate.minKmh && (candidate.maxKmh === null || kmh < candidate.maxKmh),
  );
  if (!band) throw new Error(`速度 ${kmh} km/h 不在任何區間內`);
  return band;
}

/** [from, to] 扣掉暫停時段 */
function subtractPauses(from: number, to: number, pauses: Pause[]): { from: number; to: number }[] {
  const spans: { from: number; to: number }[] = [];
  let cursor = from;
  for (const pause of pauses.toSorted((a, b) => a.from - b.from)) {
    const pauseFrom = Math.max(pause.from, from);
    const pauseTo = Math.min(pause.to, to);
    if (pauseTo <= pauseFrom) continue;
    if (pauseFrom > cursor) spans.push({ from: cursor, to: pauseFrom });
    cursor = Math.max(cursor, pauseTo);
  }
  if (to > cursor) spans.push({ from: cursor, to });
  return spans;
}

/** 參與計算的定位點索引；偵測訊號中斷時排除精度差於門檻的點（FR-REC-18） */
function usablePoints(track: TrackPoints, maxHAccM: number | null): number[] {
  const indexes: number[] = [];
  for (let i = 0; i < track.t.length; i += 1) {
    const hAccM = track.hAccM[i];
    if (maxHAccM !== null && hAccM !== null && hAccM > maxHAccM) continue;
    indexes.push(i);
  }
  return indexes;
}

/**
 * 把一段計算時段切成「有訊號」與「訊號中斷」：相鄰定位點（含時段起點與終點）間隔不小於 gapSec 的部分為中斷。
 * times 必須已排序。
 */
function splitBySignal(span: { from: number; to: number }, times: number[], gapMs: number): Span[] {
  const marks = [span.from];
  for (const t of times) if (t > span.from && t < span.to) marks.push(t);
  marks.push(span.to);

  const parts: Span[] = [];
  const add = (from: number, to: number, lost: boolean) => {
    if (to <= from) return;
    const last = parts.at(-1);
    if (last && last.lost === lost && last.to === from) last.to = to;
    else parts.push({ from, to, lost });
  };
  for (let i = 1; i < marks.length; i += 1) {
    add(marks[i - 1], marks[i], marks[i] - marks[i - 1] >= gapMs);
  }
  return parts;
}

/**
 * 累計距離與爬升對時間的折線：相鄰兩點之間的距離視為均勻發生；跨暫停的兩點之間不計距離。
 * 爬升依呼叫端傳入的門檻濾波（FR-REC-25），跨暫停或間隔達 gapMs 時重新起算，與上傳、匯入摘要相同。
 */
function cumulativeTrack(
  track: TrackPoints,
  indexes: number[],
  pauses: Pause[],
  ascentStepM: number,
  gapMs: number | null,
) {
  const t: number[] = [];
  const distance: number[] = [];
  const ascent: number[] = [];
  const elevation = createElevationAccumulator(ascentStepM);
  const crossesPause = (from: number, to: number) =>
    pauses.some((pause) => pause.from < to && pause.to > from);

  for (const i of indexes) {
    if (t.length === 0) {
      elevation.add(track.altM[i]);
      t.push(track.t[i]);
      distance.push(0);
      ascent.push(0);
      continue;
    }
    const prev = indexes[t.length - 1];
    const skip = crossesPause(track.t[prev], track.t[i]);
    const step = skip
      ? 0
      : haversineM(track.lat[prev], track.lon[prev], track.lat[i], track.lon[i]);
    if (skip || (gapMs !== null && track.t[i] - track.t[prev] >= gapMs)) elevation.reset();
    elevation.add(track.altM[i]);
    t.push(track.t[i]);
    distance.push(distance.at(-1)! + step);
    ascent.push(elevation.ascentM);
  }

  const at = (values: number[], time: number): number => {
    if (t.length === 0) return 0;
    if (time <= t[0]) return values[0];
    if (time >= t[t.length - 1]) return values[values.length - 1];
    let low = 0;
    let high = t.length - 1;
    while (high - low > 1) {
      const mid = (low + high) >> 1;
      if (t[mid] <= time) low = mid;
      else high = mid;
    }
    const ratio = (time - t[low]) / (t[high] - t[low]);
    return values[low] + (values[high] - values[low]) * ratio;
  };

  return {
    distanceBetween: (from: number, to: number) => at(distance, to) - at(distance, from),
    ascentBetween: (from: number, to: number) => at(ascent, to) - at(ascent, from),
  };
}

/**
 * 依 ParamSet 切 60 秒計算區段並判斷狀態（FR-KCAL-02、03，FR-REC-05、17、18）。
 * 計算時段 = 紀錄範圍扣掉暫停；網頁 GPS 再切出訊號中斷的時段。每個時段各自從起點每 segmentSec 切一段。
 */
export function buildSegments(input: ComputeInput, params: Params): BuiltSegment[] {
  const bands = bandsFor(params, input.type);
  const lowest = bands[0];
  const segmentMs = params.segmentSec * 1000;
  const overSpeedKmh = params.overSpeedKmh[input.type];
  const pauses = input.pauses;

  const track = input.track && input.track.t.length > 0 ? input.track : null;
  // 手動紀錄沒有軌跡：計算時段為開始後 movingSec 秒
  const rangeEnd = track ? input.endedAt : input.startedAt + input.movingSec * 1000;
  const active = subtractPauses(input.startedAt, rangeEnd, pauses);

  const detect = track !== null && input.source === 'web_gps' && params.signalLost !== undefined;
  const indexes = track ? usablePoints(track, detect ? params.signalLost!.hAccM : null) : [];
  const spans: Span[] = detect
    ? active.flatMap((span) =>
        splitBySignal(
          span,
          indexes.map((i) => track!.t[i]),
          params.signalLost!.gapSec * 1000,
        ),
      )
    : active.map((span) => ({ ...span, lost: false }));
  const cumulative = track
    ? cumulativeTrack(
        track,
        indexes,
        pauses,
        (input.source === 'gpx' ? params.gpxAscentStepM : params.ascentStepM) ?? 0,
        detect ? params.signalLost!.gapSec * 1000 : null,
      )
    : null;

  const manualSpeedMps =
    !track && input.distanceM !== null && input.movingSec > 0
      ? input.distanceM / input.movingSec
      : null;

  const segments: BuiltSegment[] = [];
  for (const span of spans) {
    for (let startT = span.from; startT < span.to; startT += segmentMs) {
      const endT = Math.min(startT + segmentMs, span.to);
      const seconds = (endT - startT) / 1000;

      if (span.lost) {
        // 中斷段不計距離，熱量與努力值以最低速度區間計算（FR-REC-18）
        segments.push({
          startT,
          endT,
          seconds,
          distanceM: 0,
          ascentM: 0,
          avgSpeedMps: 0,
          status: 'signal_lost',
          band: lowest,
        });
        continue;
      }

      if (!track && manualSpeedMps === null) {
        // 手動紀錄沒有距離：以最低速度區間計算（FR-KCAL-04）
        segments.push({
          startT,
          endT,
          seconds,
          distanceM: 0,
          ascentM: 0,
          avgSpeedMps: 0,
          status: 'counted',
          band: lowest,
        });
        continue;
      }

      const distanceM = cumulative
        ? cumulative.distanceBetween(startT, endT)
        : manualSpeedMps! * seconds;
      const ascentM = cumulative ? cumulative.ascentBetween(startT, endT) : 0;
      const avgSpeedMps = seconds > 0 ? distanceM / seconds : 0;
      // 手動紀錄用整筆的距離與時長直接換算，避免逐段相除的誤差
      const kmh = cleanKmh(
        cumulative ? (distanceM * 3.6) / seconds : (input.distanceM! * 3.6) / input.movingSec,
      );

      let status: SegmentStatus = 'counted';
      if (kmh > overSpeedKmh) status = 'over_speed';
      else if (kmh < params.idleSpeedKmh) status = 'idle';
      segments.push({
        startT,
        endT,
        seconds,
        distanceM,
        ascentM,
        avgSpeedMps,
        status,
        band: status === 'counted' ? findBand(bands, kmh) : null,
      });
    }
  }
  return segments;
}

/** 熱量（FR-KCAL-01、07）：區段熱量 = MET × 體重 × 小時數；明細依速度區間彙總 */
export function kcalCalculator(
  segments: BuiltSegment[],
  weightKg: number,
  bands: SpeedBand[],
): { kcal: number; kcalByMet: Record<string, number>; kcalBreakdown: KcalBreakdownRow[] } {
  let kcal = 0;
  const byMet = new Map<string, number>();
  const byBand = new Map<SpeedBand, { seconds: number; kcal: number }>();
  for (const segment of segments) {
    if (!segment.band) continue;
    const segmentKcal = segment.band.met * weightKg * (segment.seconds / 3600);
    kcal += segmentKcal;
    const key = String(segment.band.met);
    byMet.set(key, (byMet.get(key) ?? 0) + segment.seconds / 60);
    const row = byBand.get(segment.band) ?? { seconds: 0, kcal: 0 };
    row.seconds += segment.seconds;
    row.kcal += segmentKcal;
    byBand.set(segment.band, row);
  }

  return {
    kcal: round(kcal, 1),
    kcalByMet: Object.fromEntries([...byMet].map(([met, minutes]) => [met, round(minutes, 2)])),
    kcalBreakdown: bands.flatMap((band) => {
      const row = byBand.get(band);
      if (!row) return [];
      return [
        {
          minKmh: band.minKmh,
          maxKmh: band.maxKmh,
          met: band.met,
          durationSec: Math.round(row.seconds),
          kcal: round(row.kcal, 1),
        },
      ];
    }),
  };
}

/** 努力值（FR-EFF-01、02）：區段努力值 = 分鐘數 × 強度係數；整筆加上每 10 公尺爬升 +1，無條件捨去 */
export function effortCalculator(
  segments: BuiltSegment[],
  ascentM: number | null,
  ascentBonus: Params['ascentBonus'],
): { effortFromSegments: number; ascentBonus: number; intensityMinutes: Record<string, number> } {
  let effortFromSegments = 0;
  const byCoef = new Map<string, number>();
  for (const segment of segments) {
    if (!segment.band) continue;
    effortFromSegments += (segment.seconds / 60) * segment.band.coef;
    const key = String(segment.band.coef);
    byCoef.set(key, (byCoef.get(key) ?? 0) + segment.seconds / 60);
  }
  return {
    effortFromSegments,
    ascentBonus: Math.floor((ascentM ?? 0) / ascentBonus.perAscentM) * ascentBonus.effort,
    intensityMinutes: Object.fromEntries(
      [...byCoef].map(([coef, minutes]) => [coef, round(minutes, 2)]),
    ),
  };
}

/** 每日軟上限（FR-EFF-03）：當日累計超過 threshold 的部分乘上 overflowFactor */
export function dailyCapCalculator(
  effortRaw: number,
  dailyEffortBefore: number,
  cap: Params['dailySoftCap'],
): number {
  const room = Math.max(0, cap.threshold - dailyEffortBefore);
  const below = Math.min(effortRaw, room);
  return below + (effortRaw - below) * cap.overflowFactor;
}

/**
 * 計算一筆紀錄的區段、熱量與努力值。數值四捨五入到資料庫欄位的精度，
 * 讓重算時記憶體裡的值與資料庫讀回的值一致（NFR-EFF-01）。
 */
export const computeActivity: ComputeActivity = (input, paramSet, dayContext) => {
  const { params } = paramSet;
  const bands = bandsFor(params, input.type);
  const built = buildSegments(input, params);
  const calories = kcalCalculator(built, input.weightKg, bands);
  const effort = effortCalculator(built, input.ascentM, params.ascentBonus);
  const effortRaw = effort.effortFromSegments + effort.ascentBonus;

  return {
    paramsVersion: paramSet.version,
    weightKgUsed: input.weightKg,
    kcal: calories.kcal,
    kcalByMet: calories.kcalByMet,
    kcalBreakdown: calories.kcalBreakdown,
    intensityMinutes: effort.intensityMinutes,
    segments: built.map((segment, idx) => {
      const coef = segment.band?.coef ?? 0;
      return {
        idx,
        startT: segment.startT,
        endT: segment.endT,
        durationSec: Math.round(segment.seconds),
        distanceM: round(segment.distanceM, 1),
        ascentM: round(segment.ascentM, 1),
        avgSpeedMps: round(segment.avgSpeedMps, 3),
        status: segment.status,
        coef,
        effort: round((segment.seconds / 60) * coef, 2),
      };
    }),
    effortFromSegments: round(effort.effortFromSegments, 2),
    ascentBonus: effort.ascentBonus,
    effortRaw: round(effortRaw, 2),
    dailyEffortBefore: dayContext.dailyEffortBefore,
    effortFinal: round(
      dailyCapCalculator(effortRaw, dayContext.dailyEffortBefore, params.dailySoftCap),
      2,
    ),
  };
};

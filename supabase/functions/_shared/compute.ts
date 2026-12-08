// 計算模組的介面與暫時實作（21-supabase-schema design.md「計算模組先定介面並放暫時實作」）。
// 真正的熱量與努力值公式在 #29，徽章規則在 #38；換掉實作時不改這裡的型別。
// 只用標準 TypeScript，不用 Deno 專屬 API，讓 Vitest 能直接 import。
import type { ActivitySource, ActivityType, SegmentStatus } from '../../../src/types/enums.ts';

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
  /** 強度係數 → 分鐘數 */
  intensityMinutes: Record<string, number>;
  segments: SegmentResult[];
  effortFromSegments: number;
  ascentBonus: number;
  effortRaw: number;
  dailyEffortBefore: number;
  effortFinal: number;
}

export type ComputeActivity = (
  input: ComputeInput,
  paramSet: ParamSet,
  dayContext: DayContext,
) => ComputationResult;

/** 暫時實作每分鐘的大卡數 */
const STUB_KCAL_PER_MIN = 5;

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/**
 * 暫時實作：整筆當成一個 counted 區段，熱量每分鐘 5 大卡，努力值全為 0。
 * #29 換成依 ParamSet 切區段、查 MET 與強度係數、套用爬升加成與每日軟上限的實作。
 */
export const computeActivity: ComputeActivity = (input, paramSet, dayContext) => {
  const distanceM = input.distanceM ?? 0;
  return {
    paramsVersion: paramSet.version,
    weightKgUsed: input.weightKg,
    kcal: round((input.movingSec / 60) * STUB_KCAL_PER_MIN, 1),
    kcalByMet: {},
    intensityMinutes: {},
    segments: [
      {
        idx: 0,
        startT: input.startedAt,
        endT: input.endedAt,
        durationSec: input.elapsedSec,
        distanceM,
        ascentM: input.ascentM ?? 0,
        avgSpeedMps: input.movingSec > 0 ? round(distanceM / input.movingSec, 3) : 0,
        status: 'counted',
        coef: 0,
        effort: 0,
      },
    ],
    effortFromSegments: 0,
    ascentBonus: 0,
    effortRaw: 0,
    dailyEffortBefore: dayContext.dailyEffortBefore,
    effortFinal: 0,
  };
};

export interface BadgeGrant {
  badgeId: string;
  action: 'grant' | 'revoke';
}

/** 暫時實作：不發也不收回任何徽章。#38 換成依 badges.rule 判斷 */
export async function evaluateBadges(_userId: string, _activityId: string): Promise<BadgeGrant[]> {
  return [];
}

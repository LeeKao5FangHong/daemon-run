// 與 supabase/seed.sql、migration 中的 ParamSet 相同的內容，給單元測試與資料庫測試共用。
// 不匯入任何會連網路的模組，Vitest 的前端設定也能直接 import。
import type { ParamSet, Params } from '../../functions/_shared/compute.ts';

const BASE_PARAMS: Params = {
  segmentSec: 60,
  minDurationSec: 600,
  speedBands: {
    walk: [
      { minKmh: 0, maxKmh: 5, met: 3.0, coef: 1.0 },
      { minKmh: 5, maxKmh: null, met: 4.3, coef: 1.3 },
    ],
    run: [
      { minKmh: 0, maxKmh: 9, met: 8.0, coef: 2.0 },
      { minKmh: 9, maxKmh: 12, met: 9.8, coef: 2.6 },
      { minKmh: 12, maxKmh: null, met: 11.5, coef: 3.0 },
    ],
    ride: [
      { minKmh: 0, maxKmh: 16, met: 4.0, coef: 1.1 },
      { minKmh: 16, maxKmh: 22, met: 6.8, coef: 1.9 },
      { minKmh: 22, maxKmh: null, met: 10.0, coef: 2.6 },
    ],
  },
  ascentBonus: { perAscentM: 10, effort: 1 },
  dailySoftCap: { threshold: 150, overflowFactor: 0.5 },
  overSpeedKmh: { walk: 9, run: 25, ride: 60 },
  idleSpeedKmh: 1.5,
  idlePromptSec: 1800,
  idleAutoEndSec: 3600,
};

/** 初版：沒有 GPS 訊號中斷門檻 */
export const PARAMS_2026_12_03: ParamSet = { version: '2026-12-03.1', params: BASE_PARAMS };

/** 第二版：加上 GPS 訊號中斷門檻（FR-REC-18） */
export const PARAMS_2026_12_10: ParamSet = {
  version: '2026-12-10.1',
  params: { ...BASE_PARAMS, signalLost: { gapSec: 30, hAccM: 50 } },
};

/** 第三版：加上爬升門檻（FR-REC-25） */
export const PARAMS_2026_12_19: ParamSet = {
  version: '2026-12-19.1',
  params: { ...PARAMS_2026_12_10.params, ascentStepM: 10, gpxAscentStepM: 2 },
};

/** 目前最新的版本 */
export const LATEST_PARAMS = PARAMS_2026_12_19;

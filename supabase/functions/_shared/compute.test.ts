import { describe, expect, it } from 'vitest';

import type { ActivitySource, ActivityType } from '../../../src/types/enums.ts';
import { LATEST_PARAMS, PARAMS_2026_12_03 } from '../../tests/helpers/params.ts';
import {
  buildSegments,
  computeActivity,
  dailyCapCalculator,
  type ComputeInput,
  type ParamSet,
  type Pause,
  type TrackPoints,
} from './compute.ts';
import { summarizeGpsTrack } from './gpsUpload.ts';
import { haversineM, summarizeTrack } from './gpx.ts';

const T0 = Date.parse('2026-12-01T00:00:00Z');
const MIN = 60_000;
/** 沿經度 0 向北移動 1 度的距離；同一條經線上的大圓距離與緯度差成正比 */
const M_PER_DEG = haversineM(0, 0, 1, 0);

interface Part {
  sec: number;
  /** 這段的速度；gap 時表示中斷期間實際移動的速度 */
  kmh: number;
  /** 這段沒有任何定位點，結尾補一點 */
  gap?: boolean;
  hAccM?: number;
  altGainM?: number;
}

/** 依各段速度產生軌跡：每 stepSec 一點，從 T0 開始 */
function buildTrack(parts: Part[], stepSec = 5): { track: TrackPoints; endedAt: number } {
  const track: TrackPoints = {
    t: [T0],
    lat: [0],
    lon: [0],
    altM: [0],
    hAccM: [5],
    vAccM: [null],
    speedMps: [null],
  };
  let t = T0;
  let lat = 0;
  let alt = 0;
  const push = (hAccM: number) => {
    track.t.push(t);
    track.lat.push(lat);
    track.lon.push(0);
    track.altM.push(alt);
    track.hAccM.push(hAccM);
    track.vAccM.push(null);
    track.speedMps.push(null);
  };
  for (const part of parts) {
    const metersPerSec = part.kmh / 3.6;
    const altPerSec = (part.altGainM ?? 0) / part.sec;
    if (part.gap) {
      t += part.sec * 1000;
      lat += (metersPerSec * part.sec) / M_PER_DEG;
      alt += altPerSec * part.sec;
      push(5);
      continue;
    }
    for (let s = stepSec; s <= part.sec; s += stepSec) {
      t += stepSec * 1000;
      lat += (metersPerSec * stepSec) / M_PER_DEG;
      alt += altPerSec * stepSec;
      push(part.hAccM ?? 5);
    }
  }
  return { track, endedAt: t };
}

function gpsInput(
  type: ActivityType,
  parts: Part[],
  options: { source?: ActivitySource; weightKg?: number; pauses?: Pause[]; ascentM?: number } = {},
): ComputeInput {
  const { track, endedAt } = buildTrack(parts);
  const elapsedSec = (endedAt - T0) / 1000;
  return {
    activityId: '00000000-0000-0000-0000-000000000001',
    type,
    source: options.source ?? 'gpx',
    startedAt: T0,
    endedAt,
    elapsedSec,
    movingSec: elapsedSec,
    distanceM: null,
    ascentM: options.ascentM ?? null,
    weightKg: options.weightKg ?? 60,
    track,
    pauses: options.pauses ?? [],
  };
}

function manualInput(
  type: ActivityType,
  minutes: number,
  distanceM: number | null,
  options: { weightKg?: number; ascentM?: number | null } = {},
): ComputeInput {
  return {
    activityId: '00000000-0000-0000-0000-000000000002',
    type,
    source: 'manual',
    startedAt: T0,
    endedAt: T0 + minutes * MIN,
    elapsedSec: minutes * 60,
    movingSec: minutes * 60,
    distanceM,
    ascentM: options.ascentM ?? null,
    weightKg: options.weightKg ?? 60,
    track: null,
    pauses: [],
  };
}

const decimals = (value: number) => (String(value).split('.')[1] ?? '').length;

const run = (input: ComputeInput, paramSet: ParamSet = LATEST_PARAMS, dailyEffortBefore = 0) =>
  computeActivity(input, paramSet, { dailyEffortBefore });

const secondsBy = (input: ComputeInput, status: string, paramSet: ParamSet = LATEST_PARAMS) =>
  run(input, paramSet)
    .segments.filter((segment) => segment.status === status)
    .reduce((sum, segment) => sum + segment.durationSec, 0);

describe('kcalCalculator', () => {
  it('AC-KCAL-01 60 kg brisk walk at 5.5 km/h for 30 minutes is 129 kcal', () => {
    expect(run(manualInput('walk', 30, 2750)).kcal).toBe(129);
  });

  it('AC-KCAL-02 60 kg run at 8 km/h for 30 minutes is 240 kcal', () => {
    expect(run(manualInput('run', 30, 4000)).kcal).toBe(240);
  });

  it('AC-KCAL-03 segment at exactly 5.0 km/h uses MET 4.3', () => {
    const result = run(gpsInput('walk', [{ sec: 600, kmh: 5 }]));

    expect(result.segments.every((segment) => segment.status === 'counted')).toBe(true);
    expect(result.kcalByMet).toEqual({ '4.3': 10 });
  });

  it.each([
    ['walk', 4.99, 3.0],
    ['walk', 5.0, 4.3],
    ['run', 8.99, 8.0],
    ['run', 9.0, 9.8],
    ['run', 11.99, 9.8],
    ['run', 12.0, 11.5],
    ['ride', 15.99, 4.0],
    ['ride', 16.0, 6.8],
    ['ride', 21.99, 6.8],
    ['ride', 22.0, 10.0],
  ] as const)(
    'AC-KCAL-03 band boundary: %s at %s km/h uses MET %s (NFR-KCAL-03)',
    (type, kmh, met) => {
      const result = run(manualInput(type, 30, (kmh / 3.6) * 1800));
      expect(Object.keys(result.kcalByMet)).toEqual([String(met)]);
      expect(result.kcal).toBeCloseTo(met * 60 * 0.5, 1);
    },
  );

  it('AC-KCAL-04 70 kg manual 40-minute walk without distance is 140 kcal', () => {
    const result = run(manualInput('walk', 40, null, { weightKg: 70 }));

    expect(result.kcal).toBe(140);
    expect(result.segments.every((segment) => segment.status === 'counted')).toBe(true);
  });

  it('AC-KCAL-05 a 40-minute run with 10 minutes of over-speed segments counts only 30 minutes', () => {
    const input = gpsInput('run', [
      { sec: 1800, kmh: 8 },
      { sec: 600, kmh: 80 },
    ]);
    const result = run(input);

    expect(result.kcal).toBe(240);
    expect(secondsBy(input, 'counted')).toBe(1800);
    expect(secondsBy(input, 'over_speed')).toBe(600);
    expect(result.kcalByMet).toEqual({ '8': 30 });
  });

  it('AC-KCAL-06 uses the weight passed in and stores it as weightKgUsed', () => {
    const result = run(manualInput('run', 30, 4000, { weightKg: 60 }));

    expect(result.weightKgUsed).toBe(60);
    expect(result.kcal).toBe(240);
  });

  it('AC-KCAL-07 breakdown rows add up to the listed calories within 1 kcal', () => {
    const result = run(
      gpsInput('walk', [
        { sec: 1200, kmh: 4 },
        { sec: 600, kmh: 5.5 },
      ]),
    );

    expect(result.kcalBreakdown).toEqual([
      { minKmh: 0, maxKmh: 5, met: 3.0, durationSec: 1200, kcal: 60 },
      { minKmh: 5, maxKmh: null, met: 4.3, durationSec: 600, kcal: 43 },
    ]);
    expect(result.kcal).toBe(103);
  });

  it('AC-KCAL-07 breakdown of a mixed run stays within 1 kcal of the total (NFR-KCAL-02)', () => {
    const input = gpsInput(
      'run',
      [
        { sec: 437, kmh: 8.3 },
        { sec: 611, kmh: 10.7 },
        { sec: 200, kmh: 40 },
        { sec: 913, kmh: 12.4 },
        { sec: 123, kmh: 1 },
      ],
      { weightKg: 73.4 },
    );
    const result = run(input);
    const rowsKcal = result.kcalBreakdown.reduce((sum, row) => sum + row.kcal, 0);
    const rowsSec = result.kcalBreakdown.reduce((sum, row) => sum + row.durationSec, 0);

    expect(Math.abs(rowsKcal - result.kcal)).toBeLessThanOrEqual(1);
    expect(rowsSec).toBe(secondsBy(input, 'counted'));
    expect(result.kcalBreakdown.map((row) => row.met)).toEqual([8.0, 9.8, 11.5]);
  });
});

describe('buildSegments', () => {
  it('FR-REC-25 各區段爬升加總等於上傳摘要的爬升（含暫停、訊號中斷與高度抖動）', () => {
    const input = gpsInput(
      'ride',
      [
        { sec: 600, kmh: 18 },
        { sec: 120, kmh: 18, gap: true },
        { sec: 600, kmh: 18 },
        { sec: 120, kmh: 0, gap: true },
        { sec: 600, kmh: 18 },
      ],
      { source: 'web_gps' },
    );
    const track = input.track!;
    const pauseFrom = T0 + 1320 * 1000;
    input.pauses = [{ from: pauseFrom + 1000, to: pauseFrom + 119_000 }];
    const jitter = [0, 8, 1, 7, 0, 8, 2, 0];
    track.altM = track.t.map((_, i) => 100 + jitter[i % 8] + i * 0.5);

    const segmentSum = buildSegments(input, LATEST_PARAMS.params).reduce(
      (sum, segment) => sum + segment.ascentM,
      0,
    );
    const summary = summarizeGpsTrack(
      {
        type: input.type,
        startedAt: input.startedAt,
        endedAt: input.endedAt,
        endReason: 'manual',
        pauses: input.pauses,
        track,
      },
      LATEST_PARAMS.params,
    );

    expect(summary.ascentM).toBeGreaterThan(0);
    expect(Math.abs(segmentSum - summary.ascentM)).toBeLessThanOrEqual(0.1);
  });

  it('FR-REC-25 GPX 各區段爬升用 GPX 門檻，加總等於匯入摘要的爬升', () => {
    const input = gpsInput('ride', [{ sec: 1800, kmh: 18 }], { source: 'gpx' });
    const track = input.track!;
    const wave = [0, 3, 0, 3, 1, 4, 0, 3];
    track.altM = track.t.map((_, i) => 100 + wave[i % 8]);

    const segmentSum = buildSegments(input, LATEST_PARAMS.params).reduce(
      (sum, segment) => sum + segment.ascentM,
      0,
    );
    const summary = summarizeTrack(
      track,
      LATEST_PARAMS.params.idleSpeedKmh,
      LATEST_PARAMS.params.gpxAscentStepM ?? 0,
    );

    // 3 m 起伏在 GPX 的 2 m 門檻下會計入；若誤用 GPS 的 10 m 門檻會是 0
    expect(summary.ascentM).toBeGreaterThan(0);
    expect(Math.abs(segmentSum - summary.ascentM)).toBeLessThanOrEqual(0.1);
  });

  it('splits the computed range into 60-second segments, the last one shorter', () => {
    const result = run(manualInput('walk', 30, 2750));
    const lastIdx = result.segments.length - 1;

    expect(result.segments).toHaveLength(30);
    expect(result.segments.map((segment) => segment.idx)).toEqual([...Array(30).keys()]);
    expect(result.segments[0]).toMatchObject({ startT: T0, endT: T0 + MIN, durationSec: 60 });
    expect(result.segments[lastIdx].endT).toBe(T0 + 30 * MIN);

    const short = run(gpsInput('walk', [{ sec: 650, kmh: 5.5 }]));
    expect(short.segments.map((segment) => segment.durationSec)).toEqual([
      ...Array(10).fill(60),
      50,
    ]);
  });

  it.each([
    ['run', 'gpx', 25.0, 'counted'],
    ['run', 'gpx', 25.01, 'over_speed'],
    ['walk', 'gpx', 1.5, 'counted'],
    ['walk', 'gpx', 1.49, 'idle'],
  ] as const)(
    'AC-KCAL-05 limits are exclusive: %s %s at %s km/h is %s',
    (type, source, kmh, status) => {
      const result = run(gpsInput(type, [{ sec: 600, kmh }], { source }));
      expect(new Set(result.segments.map((segment) => segment.status))).toEqual(new Set([status]));
    },
  );

  it('AC-KCAL-05 a manual 30-minute run of 15 km is over_speed with 0 kcal', () => {
    const result = run(manualInput('run', 30, 15_000));

    expect(result.segments.every((segment) => segment.status === 'over_speed')).toBe(true);
    expect(result.kcal).toBe(0);
    expect(result.effortFinal).toBe(0);
  });

  it('idle and over-speed segments have coefficient 0 and no effort', () => {
    const result = run(
      gpsInput('walk', [
        { sec: 300, kmh: 1 },
        { sec: 300, kmh: 20 },
      ]),
    );

    expect(result.segments.every((segment) => segment.coef === 0 && segment.effort === 0)).toBe(
      true,
    );
  });
});

describe('effortCalculator', () => {
  it('AC-EFF-01 run at 8 km/h for 30 minutes with no ascent has effortFinal 60', () => {
    const result = run(manualInput('run', 30, 4000));

    expect(result.effortFromSegments).toBe(60);
    expect(result.ascentBonus).toBe(0);
    expect(result.effortFinal).toBe(60);
    expect(result.intensityMinutes).toEqual({ '2': 30 });
  });

  it.each([
    [55, 5],
    [0, 0],
    [9, 0],
    [10, 1],
  ])('AC-EFF-02 %s meters of ascent gives ascentBonus %s', (ascentM, bonus) => {
    const result = run(manualInput('walk', 30, null, { ascentM }));
    expect(result.ascentBonus).toBe(bonus);
    expect(result.effortRaw).toBe(30 + bonus);
  });

  it('AC-EFF-02 a record without ascent has no bonus', () => {
    expect(run(manualInput('walk', 30, null, { ascentM: null })).ascentBonus).toBe(0);
  });
});

describe('dailyCapCalculator', () => {
  it('AC-EFF-03 day at 140 plus a raw effort of 30 gives effortFinal 20', () => {
    const result = run(manualInput('run', 15, 2000), LATEST_PARAMS, 140);

    expect(result.effortRaw).toBe(30);
    expect(result.dailyEffortBefore).toBe(140);
    expect(result.effortFinal).toBe(20);
  });

  it.each([
    [0, 150, 150],
    [120, 30, 30],
    [140, 30, 20],
    [150, 30, 15],
    [200, 30, 15],
  ])('AC-EFF-03 soft cap: before %s, raw %s gives %s (NFR-EFF-03)', (before, raw, final) => {
    expect(dailyCapCalculator(raw, before, LATEST_PARAMS.params.dailySoftCap)).toBe(final);
  });
});

describe('pauses', () => {
  it('AC-REC-19 paused periods produce no segments and no distance across the pause', () => {
    // 40 分鐘健走，暫停兩次各 5 分鐘；暫停時走了 200 公尺（每次 100 公尺），期間沒有定位點
    const pauseKmh = (100 / 300) * 3.6;
    const input = gpsInput(
      'walk',
      [
        { sec: 600, kmh: 5.5 },
        { sec: 300, kmh: pauseKmh, gap: true },
        { sec: 900, kmh: 5.5 },
        { sec: 300, kmh: pauseKmh, gap: true },
        { sec: 300, kmh: 5.5 },
      ],
      { source: 'web_gps' },
    );
    const pauses = [
      { from: T0 + 10 * MIN, to: T0 + 15 * MIN },
      { from: T0 + 30 * MIN, to: T0 + 35 * MIN },
    ];
    const result = run({ ...input, pauses, movingSec: 1800 });

    for (const pause of pauses) {
      expect(
        result.segments.some((segment) => segment.startT < pause.to && segment.endT > pause.from),
      ).toBe(false);
    }
    expect(result.segments.every((segment) => segment.status === 'counted')).toBe(true);
    expect(result.segments.reduce((sum, segment) => sum + segment.durationSec, 0)).toBe(1800);
    const distanceM = result.segments.reduce((sum, segment) => sum + segment.distanceM, 0);
    expect(distanceM).toBeCloseTo((5.5 / 3.6) * 1800, -1);
    expect(result.kcal).toBe(129);
  });
});

describe('signal_lost', () => {
  it('AC-REC-21 a 2-minute gap is signal_lost at MET 8.0 and a 25-second gap is not', () => {
    const input = gpsInput(
      'run',
      [
        { sec: 600, kmh: 8 },
        { sec: 120, kmh: 8, gap: true },
        { sec: 600, kmh: 8 },
        { sec: 25, kmh: 8, gap: true },
        { sec: 575, kmh: 8 },
      ],
      { source: 'web_gps' },
    );
    const result = run(input);
    const lost = result.segments.filter((segment) => segment.status === 'signal_lost');

    expect(lost.reduce((sum, segment) => sum + segment.durationSec, 0)).toBe(120);
    expect(lost[0]).toMatchObject({ startT: T0 + 10 * MIN, distanceM: 0, avgSpeedMps: 0 });
    expect(lost.every((segment) => segment.coef === 2.0)).toBe(true);
    expect(result.kcalByMet).toEqual({ '8': 32 });
  });

  it('AC-REC-22 three minutes of points with 80 m accuracy are signal_lost with no distance', () => {
    const input = gpsInput(
      'walk',
      [
        { sec: 600, kmh: 5.5 },
        { sec: 180, kmh: 5.5, hAccM: 80 },
        { sec: 600, kmh: 5.5 },
      ],
      { source: 'web_gps' },
    );
    const result = run(input);
    const lost = result.segments.filter((segment) => segment.status === 'signal_lost');

    expect(lost.reduce((sum, segment) => sum + segment.durationSec, 0)).toBeGreaterThanOrEqual(180);
    expect(lost.every((segment) => segment.distanceM === 0)).toBe(true);
  });

  it('AC-KCAL-09 a 10-minute signal_lost stretch of a 60 kg run is 80 kcal at MET 8.0', () => {
    const result = run(
      gpsInput(
        'run',
        [
          { sec: 1200, kmh: 10 },
          { sec: 600, kmh: 10, gap: true },
        ],
        { source: 'web_gps' },
      ),
    );

    // 20 分鐘 10 km/h（MET 9.8）196 大卡 + 中斷 10 分鐘以 MET 8.0 計 80 大卡
    expect(result.kcal).toBe(276);
    expect(result.kcalBreakdown).toContainEqual({
      minKmh: 0,
      maxKmh: 9,
      met: 8,
      durationSec: 600,
      kcal: 80,
    });
  });

  it('AC-EFF-07 a 10-minute signal_lost stretch of a run adds effort 20 at coefficient 2.0', () => {
    const result = run(
      gpsInput(
        'run',
        [
          { sec: 1200, kmh: 10 },
          { sec: 600, kmh: 10, gap: true },
        ],
        { source: 'web_gps' },
      ),
    );

    // 20 分鐘 × 2.6 = 52，中斷 10 分鐘 × 2.0 = 20
    expect(result.effortFromSegments).toBe(72);
    expect(result.intensityMinutes).toEqual({ '2': 10, '2.6': 20 });
  });

  it.each([
    [29, 0],
    [30, 30],
  ])('AC-REC-21 a %s-second gap gives %s seconds of signal_lost', (gapSec, lostSec) => {
    const input = gpsInput(
      'walk',
      [
        { sec: 300, kmh: 5.5 },
        { sec: gapSec, kmh: 5.5, gap: true },
        { sec: 300, kmh: 5.5 },
      ],
      { source: 'web_gps' },
    );
    expect(secondsBy(input, 'signal_lost')).toBe(lostSec);
  });

  it('AC-REC-22 points with exactly 50 m accuracy are used normally', () => {
    const input = gpsInput(
      'walk',
      [
        { sec: 300, kmh: 5.5 },
        { sec: 180, kmh: 5.5, hAccM: 50 },
        { sec: 300, kmh: 5.5 },
      ],
      { source: 'web_gps' },
    );
    expect(secondsBy(input, 'signal_lost')).toBe(0);
  });

  it('does not detect signal_lost for GPX imports or parameter sets without thresholds', () => {
    const parts: Part[] = [
      { sec: 600, kmh: 8 },
      { sec: 120, kmh: 8, gap: true },
      { sec: 600, kmh: 8 },
    ];

    expect(secondsBy(gpsInput('run', parts, { source: 'gpx' }), 'signal_lost')).toBe(0);
    expect(
      secondsBy(gpsInput('run', parts, { source: 'web_gps' }), 'signal_lost', PARAMS_2026_12_03),
    ).toBe(0);
  });
});

describe('computeActivity', () => {
  it('NFR-EFF-01 the same input and parameter version give exactly the same result', () => {
    const input = gpsInput(
      'ride',
      [
        { sec: 900, kmh: 18, altGainM: 42 },
        { sec: 700, kmh: 24 },
      ],
      { ascentM: 42 },
    );

    expect(run(input, LATEST_PARAMS, 37)).toEqual(run(input, LATEST_PARAMS, 37));
  });

  it('rounds results to the database column precision', () => {
    const result = run(
      gpsInput('ride', [{ sec: 1000, kmh: 17.3 }], { weightKg: 61.7, ascentM: 23 }),
      LATEST_PARAMS,
      12.345,
    );
    expect(decimals(result.kcal)).toBeLessThanOrEqual(1);
    expect(decimals(result.effortFinal)).toBeLessThanOrEqual(2);
    expect(result.segments.every((segment) => Number.isInteger(segment.durationSec))).toBe(true);
    expect(result.paramsVersion).toBe(LATEST_PARAMS.version);
  });

  it('throws when the activity type has no speed bands', () => {
    const broken: ParamSet = {
      ...LATEST_PARAMS,
      params: {
        ...LATEST_PARAMS.params,
        speedBands: { ...LATEST_PARAMS.params.speedBands, run: [] },
      },
    };
    expect(() => run(manualInput('run', 30, 4000), broken)).toThrow();
  });
});

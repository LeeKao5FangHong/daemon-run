import { describe, expect, it } from 'vitest';

import { createGpsActivityRequestSchema } from '../../../src/types/api/activities.ts';
import type { EndReason } from '../../../src/types/enums.ts';
import { buildTrack, type TrackPart } from '../../tests/helpers/buildTrack.ts';
import { LATEST_PARAMS, PARAMS_2026_12_03, PARAMS_2026_12_10 } from '../../tests/helpers/params.ts';
import type { Pause, TrackPoints } from './compute.ts';
import { EndpointError } from './errors.ts';
import {
  roundGpsTrack,
  summarizeGpsTrack,
  validateGpsUpload,
  type GpsUploadInput,
} from './gpsUpload.ts';

const T0 = Date.parse('2026-12-01T00:00:00Z');
const MIN = 60_000;
const HOUR = 60 * MIN;
const params = LATEST_PARAMS.params;

function upload(
  parts: TrackPart[],
  options: { endReason?: EndReason; endedAt?: number; pauses?: Pause[] } = {},
): GpsUploadInput {
  const built = buildTrack({ startedAt: T0, parts });
  return {
    type: 'walk',
    startedAt: T0,
    endedAt: options.endedAt ?? built.endedAt,
    endReason: options.endReason ?? 'manual',
    pauses: options.pauses ?? built.pauses,
    track: built.track,
  };
}

function errorCode(run: () => unknown): string | null {
  try {
    run();
    return null;
  } catch (error) {
    if (error instanceof EndpointError) return error.code;
    throw error;
  }
}

describe('buildTrack', () => {
  it('produces the same track for the same parts', () => {
    const parts: TrackPart[] = [
      { sec: 60, kmh: 5 },
      { sec: 30, kmh: 5, pause: true },
      { sec: 60, kmh: 5 },
    ];
    expect(buildTrack({ startedAt: T0, parts })).toEqual(buildTrack({ startedAt: T0, parts }));
  });
});

const walk20 = () => upload([{ sec: 20 * 60, kmh: 5 }]);

describe('validateGpsUpload', () => {
  it('accepts a 20-minute walk without pauses', () => {
    expect(errorCode(() => validateGpsUpload(walk20(), params))).toBeNull();
  });

  it('AC-REC-20 rejects overlapping pauses and a pause outside the recording', () => {
    const base = walk20();
    const overlapping = [
      { from: T0 + 5 * MIN, to: T0 + 8 * MIN },
      { from: T0 + 7 * MIN, to: T0 + 9 * MIN },
    ];
    const outside = [{ from: base.endedAt - MIN, to: base.endedAt + MIN }];
    const beforeStart = [{ from: T0 - MIN, to: T0 + MIN }];
    const empty = [{ from: T0 + 5 * MIN, to: T0 + 5 * MIN }];

    for (const pauses of [overlapping, outside, beforeStart, empty]) {
      expect(errorCode(() => validateGpsUpload({ ...base, pauses }, params))).toBe(
        'invalid_request',
      );
    }
  });

  it('AC-REC-20 accepts pauses that touch each other or the recording edges, in any order', () => {
    const base = walk20();
    const pauses = [
      { from: T0 + 8 * MIN, to: base.endedAt },
      { from: T0, to: T0 + MIN },
      { from: T0 + MIN, to: T0 + 2 * MIN },
    ];
    // 扣掉暫停後還有 10 分鐘以上
    expect(errorCode(() => validateGpsUpload({ ...base, pauses }, params))).toBe(
      'duration_too_short',
    );
    expect(
      errorCode(() => validateGpsUpload({ ...base, pauses: pauses.slice(1) }, params)),
    ).toBeNull();
  });

  it('AC-REC-23 rejects an idle auto-ended upload whose end is after the last point', () => {
    const base = upload([{ sec: 40 * 60, kmh: 5 }]);
    const lastT = base.track.t.at(-1)!;

    expect(
      errorCode(() =>
        validateGpsUpload({ ...base, endReason: 'idle_auto', endedAt: lastT + 1 }, params),
      ),
    ).toBe('invalid_request');
    expect(
      errorCode(() =>
        validateGpsUpload({ ...base, endReason: 'idle_auto', endedAt: lastT }, params),
      ),
    ).toBeNull();
    expect(
      errorCode(() =>
        validateGpsUpload({ ...base, endReason: 'idle_auto', endedAt: lastT - 10 * MIN }, params),
      ),
    ).toBeNull();
  });

  it('AC-REC-25 accepts exactly 12 hours and rejects anything longer', () => {
    const base = upload([{ sec: 60, kmh: 5 }]);

    expect(
      errorCode(() =>
        validateGpsUpload({ ...base, endReason: 'max_duration', endedAt: T0 + 12 * HOUR }, params),
      ),
    ).toBeNull();
    expect(
      errorCode(() =>
        validateGpsUpload({ ...base, endReason: 'manual', endedAt: T0 + 12 * HOUR + 1 }, params),
      ),
    ).toBe('invalid_request');
  });

  it('FR-REC-04 rejects 8 minutes, and 15 minutes with 6 minutes of pauses', () => {
    const short = upload([{ sec: 8 * 60, kmh: 5 }]);
    const paused = upload([
      { sec: 5 * 60, kmh: 5 },
      { sec: 6 * 60, kmh: 5, pause: true },
      { sec: 4 * 60, kmh: 5 },
    ]);

    expect(paused.endedAt - paused.startedAt).toBe(15 * MIN);
    expect(errorCode(() => validateGpsUpload(short, params))).toBe('duration_too_short');
    expect(errorCode(() => validateGpsUpload(paused, params))).toBe('duration_too_short');
  });

  it('rejects an end time that is not after the start', () => {
    const base = walk20();
    expect(errorCode(() => validateGpsUpload({ ...base, endedAt: T0 }, params))).toBe(
      'invalid_request',
    );
  });
});

const requestBody = () => {
  const { track, endedAt } = buildTrack({ startedAt: T0, parts: [{ sec: 600, kmh: 5 }] });
  return {
    id: '6f1a3e9c-2b7d-4c41-9a43-0d1e5b7c8f20',
    type: 'walk',
    startedAt: T0,
    endedAt,
    endReason: 'manual',
    pauses: [],
    track,
  };
};

/** 第二個定位點的速度改成 speedMps */
const withSpeed = (speedMps: number) => {
  const body = requestBody();
  body.track.speedMps[1] = speedMps;
  return body;
};

describe('createGpsActivityRequestSchema', () => {
  it('accepts a well-formed upload', () => {
    expect(createGpsActivityRequestSchema.safeParse(requestBody()).success).toBe(true);
  });

  it('rejects columns of different lengths, decreasing times and a single point', () => {
    const uneven = requestBody();
    uneven.track.lat.pop();
    const decreasing = requestBody();
    [decreasing.track.t[1], decreasing.track.t[2]] = [decreasing.track.t[2], decreasing.track.t[1]];
    const single = requestBody();
    for (const key of Object.keys(single.track) as (keyof TrackPoints)[]) {
      single.track[key] = single.track[key].slice(0, 1) as never;
    }

    for (const invalid of [uneven, decreasing, single]) {
      expect(createGpsActivityRequestSchema.safeParse(invalid).success).toBe(false);
    }
  });

  it('accepts a speed of 999.99 m/s and rejects 999.996 m/s, which rounds to 1000', () => {
    expect(createGpsActivityRequestSchema.safeParse(withSpeed(999.99)).success).toBe(true);
    expect(createGpsActivityRequestSchema.safeParse(withSpeed(999.996)).success).toBe(false);
  });

  it('accepts max_duration and rejects an unknown end reason', () => {
    expect(
      createGpsActivityRequestSchema.safeParse({ ...requestBody(), endReason: 'max_duration' })
        .success,
    ).toBe(true);
    expect(
      createGpsActivityRequestSchema.safeParse({ ...requestBody(), endReason: 'other' }).success,
    ).toBe(false);
  });
});

describe('roundGpsTrack', () => {
  it('NFR-REC-06 rounds lat/lon to 7, altitude and accuracy to 1, speed to 2 decimals', () => {
    const track: TrackPoints = {
      t: [T0],
      lat: [25.033964812],
      lon: [121.564468049],
      altM: [12.345],
      hAccM: [4.86],
      vAccM: [3.04],
      speedMps: [2.4567],
    };

    expect(roundGpsTrack(track)).toEqual({
      t: [T0],
      lat: [25.0339648],
      lon: [121.564468],
      altM: [12.3],
      hAccM: [4.9],
      vAccM: [3],
      speedMps: [2.46],
    });
  });

  it('NFR-REC-06 keeps null values', () => {
    const track: TrackPoints = {
      t: [T0],
      lat: [25],
      lon: [121],
      altM: [null],
      hAccM: [null],
      vAccM: [null],
      speedMps: [null],
    };
    expect(roundGpsTrack(track)).toEqual(track);
  });
});

describe('summarizeGpsTrack', () => {
  it('AC-REC-19 two 5-minute pauses are excluded from moving time and distance', () => {
    // 40 分鐘健走，暫停兩次各 5 分鐘；暫停時走了 200 公尺（每次 100 公尺），期間沒有定位點
    const pauseKmh = (100 / 300) * 3.6;
    const input = upload([
      { sec: 600, kmh: 5.5 },
      { sec: 300, kmh: pauseKmh, pause: true },
      { sec: 900, kmh: 5.5 },
      { sec: 300, kmh: pauseKmh, pause: true },
      { sec: 300, kmh: 5.5 },
    ]);
    const summary = summarizeGpsTrack(input, params);

    expect(input.pauses).toHaveLength(2);
    expect(summary.elapsedSec).toBe(2400);
    expect(summary.movingSec).toBe(1800);
    // 30 分鐘 × 5.5 km/h = 2750 公尺；暫停兩側的點之間不計距離，所以少於 2750 公尺、不含 200 公尺
    expect(summary.distanceM).toBeLessThanOrEqual(2750);
    expect(summary.distanceM).toBeGreaterThan(2740);
    expect(summary.avgSpeedMps).toBeCloseTo(summary.distanceM / 1800, 3);
  });

  it('AC-REC-21 a 2-minute gap is not counted as distance and a 25-second gap is', () => {
    const input: GpsUploadInput = {
      ...upload([
        { sec: 600, kmh: 8 },
        { sec: 120, kmh: 8, gap: true },
        { sec: 600, kmh: 8 },
        { sec: 25, kmh: 8, gap: true },
        { sec: 575, kmh: 8 },
      ]),
      type: 'run',
    };
    const summary = summarizeGpsTrack(input, params);
    const metersPerSec = 8 / 3.6;

    // 中斷的 2 分鐘不計距離；其餘 1800 秒（含 25 秒那段）照常計入
    expect(summary.distanceM).toBeCloseTo(metersPerSec * 1800, -1);
    // signal_lost 不是閒置，仍算移動時間
    expect(summary.movingSec).toBe(1920);
  });

  it('AC-REC-08 points after an idle auto-end are kept out of the summary', () => {
    // 走 30 分鐘後停在原地 60 分鐘，閒置開始時自動結束
    const base = upload([
      { sec: 1800, kmh: 5 },
      { sec: 3600, kmh: 0 },
    ]);
    const input = { ...base, endReason: 'idle_auto' as const, endedAt: T0 + 30 * MIN };
    const summary = summarizeGpsTrack(input, params);

    expect(summary.elapsedSec).toBe(1800);
    expect(summary.movingSec).toBe(1800);
    expect(summary.distanceM).toBeCloseTo((5 / 3.6) * 1800, -1);
  });

  it('AC-REC-29 平地抖動的上傳軌跡爬升與下降為 0', () => {
    const input = walk20();
    const jitter = [100, 108, 101, 107, 100, 108, 102, 100];
    input.track.altM = input.track.t.map((_, i) => jitter[i % jitter.length]);
    const summary = summarizeGpsTrack(input, params);

    expect(summary.ascentM).toBe(0);
    expect(summary.descentM).toBe(0);
  });

  it('AC-REC-30 持續上坡的上傳軌跡爬升 60', () => {
    const input = walk20();
    input.track.altM = input.track.t.map((_, i) => Math.min(100 + i, 160));
    const summary = summarizeGpsTrack(input, params);

    expect(summary.ascentM).toBe(60);
    expect(summary.descentM).toBe(0);
  });

  it('ParamSet 沒有爬升門檻時逐點加總（舊版本重算結果不變）', () => {
    const input = walk20();
    const jitter = [100, 108, 101, 107, 100, 108, 102, 100];
    input.track.altM = input.track.t.map((_, i) => jitter[i % jitter.length]);
    const summary = summarizeGpsTrack(input, PARAMS_2026_12_10.params);

    // 20 分鐘每秒一點共 1201 點、1200 個間隔，每 8 點一輪上升 8 + 6 + 8 = 22 m，共 150 輪
    expect(summary.ascentM).toBe(150 * 22);
  });

  it('暫停後爬升重新起算：暫停前後各升 8 m、暫停中升 100 m 時爬升為 0', () => {
    const input = upload([
      { sec: 600, kmh: 5, altGainM: 8 },
      { sec: 300, kmh: 5, pause: true, altGainM: 100 },
      { sec: 600, kmh: 5, altGainM: 8 },
    ]);
    const summary = summarizeGpsTrack(input, params);

    expect(summary.ascentM).toBe(0);
  });

  it('10 m 門檻下暫停中的高度變化不計入爬升與下降', () => {
    const input = upload([
      { sec: 600, kmh: 5, altGainM: 35 },
      { sec: 300, kmh: 5, pause: true, altGainM: 100 },
      { sec: 600, kmh: 5, altGainM: -25 },
    ]);
    const summary = summarizeGpsTrack(input, params);

    // 門檻 10 m：35 m 上坡計入 30 m，25 m 下坡計入 20 m；暫停中的 100 m 都不計
    expect(summary.ascentM).toBeCloseTo(30, 0);
    expect(summary.descentM).toBeCloseTo(20, 0);
  });

  it('精度差的點不參與爬升：精度 80 m 的點比前後高 50 m 時爬升為 0', () => {
    const input = walk20();
    input.track.altM = input.track.t.map(() => 100);
    input.track.altM[600] = 150;
    input.track.hAccM[600] = 80;
    const summary = summarizeGpsTrack(input, params);

    expect(summary.ascentM).toBe(0);
    expect(summary.descentM).toBe(0);
  });

  it('訊號中斷後爬升重新起算：40 秒沒有定位點、前後高度差 50 m 時爬升為 0', () => {
    const input = upload([
      { sec: 600, kmh: 5 },
      { sec: 40, kmh: 5, gap: true, altGainM: 50 },
      { sec: 600, kmh: 5 },
    ]);
    const summary = summarizeGpsTrack(input, params);

    expect(summary.ascentM).toBe(0);
    expect(summary.descentM).toBe(0);
  });

  it('counts ascent and descent inside the recording only, skipping pauses', () => {
    const input = upload([
      { sec: 600, kmh: 5, altGainM: 30 },
      { sec: 300, kmh: 5, pause: true, altGainM: 100 },
      { sec: 600, kmh: 5, altGainM: -20 },
    ]);
    // 這個測試只驗證暫停，用沒有爬升門檻的版本，不受門檻影響
    const summary = summarizeGpsTrack(input, PARAMS_2026_12_10.params);

    expect(summary.ascentM).toBeCloseTo(30, 0);
    expect(summary.descentM).toBeCloseTo(20, 0);
  });

  it('uses the highest point speed and falls back to segment speeds without speeds', () => {
    const input = upload([
      { sec: 600, kmh: 5 },
      { sec: 600, kmh: 6 },
    ]);
    expect(summarizeGpsTrack(input, params).maxSpeedMps).toBeCloseTo(6 / 3.6, 3);

    const noSpeed = {
      ...input,
      track: { ...input.track, speedMps: input.track.speedMps.map(() => null) },
    };
    expect(summarizeGpsTrack(noSpeed, params).maxSpeedMps).toBeCloseTo(6 / 3.6, 2);
  });

  it('NFR-COM-12 the same upload gives the same summary, also without signal detection', () => {
    const input = upload([
      { sec: 600, kmh: 5 },
      { sec: 120, kmh: 5, gap: true },
      { sec: 600, kmh: 5 },
    ]);

    expect(summarizeGpsTrack(input, params)).toEqual(summarizeGpsTrack(input, params));
    // 初版沒有 signalLost：中斷照常計距離
    expect(summarizeGpsTrack(input, PARAMS_2026_12_03.params).distanceM).toBeGreaterThan(
      summarizeGpsTrack(input, params).distanceM,
    );
  });
});

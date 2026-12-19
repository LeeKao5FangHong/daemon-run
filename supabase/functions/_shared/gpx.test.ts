import { describe, expect, it } from 'vitest';

import { LATEST_PARAMS } from '../../tests/helpers/params.ts';
import { EndpointError } from './errors.ts';
import { buildGpx, parseGpx, summarizeTrack } from './gpx.ts';

const start = Date.parse('2026-11-20T22:00:00Z');
const GPX_STEP_M = LATEST_PARAMS.params.gpxAscentStepM ?? 0;

/** 每 10 秒一點、往北每點約 25 公尺（約 9 km/h），共 minutes 分鐘 */
function samplePoints(minutes: number) {
  return Array.from({ length: minutes * 6 + 1 }, (_, i) => ({
    lat: 25 + i * 0.000225,
    lon: 121.5,
    ele: 10 + (i % 2),
    time: start + i * 10_000,
  }));
}

function errorCode(run: () => unknown): string | undefined {
  try {
    run();
  } catch (error) {
    if (error instanceof EndpointError) return error.code;
    throw error;
  }
  return undefined;
}

describe('parseGpx', () => {
  it('reads every track point with its time and elevation', () => {
    const track = parseGpx(buildGpx(samplePoints(1)));

    expect(track.t).toHaveLength(7);
    expect(track.t[0]).toBe(start);
    expect(track.t[6]).toBe(start + 60_000);
    expect(track.lat[1]).toBeCloseTo(25.000225, 6);
    expect(track.altM[0]).toBe(10);
    expect(track.speedMps[0]).toBeNull();
  });

  it('rejects truncated XML, DOCTYPE and entity declarations as invalid_gpx', () => {
    const gpx = buildGpx(samplePoints(1));
    const truncated = gpx.slice(0, gpx.length / 2);
    const doctype = gpx.replace(
      '<gpx',
      '<!DOCTYPE gpx [<!ENTITY xxe SYSTEM "file:///etc/passwd">]>\n<gpx',
    );

    expect(errorCode(() => parseGpx(truncated))).toBe('invalid_gpx');
    expect(errorCode(() => parseGpx(doctype))).toBe('invalid_gpx');
    expect(errorCode(() => parseGpx('<gpx></gpx>'))).toBe('invalid_gpx');
  });

  it('rejects content that is not XML as invalid_file_type', () => {
    expect(errorCode(() => parseGpx('\xFF\xD8\xFF\xE0 JFIF'))).toBe('invalid_file_type');
  });
});

describe('summarizeTrack', () => {
  it('takes the start time and duration from the file', () => {
    const summary = summarizeTrack(parseGpx(buildGpx(samplePoints(45))), 1.5, 0);

    expect(summary.startedAt).toBe(start);
    expect(summary.endedAt).toBe(start + 45 * 60_000);
    expect(summary.elapsedSec).toBe(2700);
    expect(summary.movingSec).toBe(2700);
    expect(summary.distanceM).toBeCloseTo(6757, -1);
    expect(summary.ascentM).toBe(135);
  });

  it('AC-REC-31 高度在 100–101 m 跳動的 GPX 爬升與下降為 0', () => {
    const points = samplePoints(45).map((point, i) => ({ ...point, ele: 100 + (i % 2) }));
    const summary = summarizeTrack(parseGpx(buildGpx(points)), 1.5, GPX_STEP_M);

    expect(summary.ascentM).toBe(0);
    expect(summary.descentM).toBe(0);
  });

  it('AC-REC-32 高度依序 100、103、100、103、100 m 的 GPX 爬升 6、下降 6', () => {
    const alts = [100, 103, 100, 103, 100];
    const points = samplePoints(45).map((point, i) => ({ ...point, ele: alts[Math.min(i, 4)] }));
    const summary = summarizeTrack(parseGpx(buildGpx(points)), 1.5, GPX_STEP_M);

    expect(summary.ascentM).toBe(6);
    expect(summary.descentM).toBe(6);
  });
});

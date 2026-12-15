import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { GeoFix } from './locationSource';
import { gpxReplaySource, parseGpx } from './gpxReplaySource';

const GPX = `<?xml version="1.0"?>
<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">
  <trk><trkseg>
    <trkpt lat="25.0" lon="121.5"><ele>10</ele><time>2026-01-01T00:00:00Z</time></trkpt>
    <trkpt lat="25.0001" lon="121.5"><ele>11</ele><time>2026-01-01T00:00:10Z</time></trkpt>
    <trkpt lat="25.0002" lon="121.5"><time>2026-01-01T00:00:20Z</time></trkpt>
  </trkseg></trk>
</gpx>`;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-13T00:00:00Z'));
});
afterEach(() => vi.useRealTimers());

describe('GPX 重播', () => {
  it('解析 trkpt 的經緯度、高度與時間', () => {
    const points = parseGpx(GPX);
    expect(points).toHaveLength(3);
    expect(points[0]).toMatchObject({ lat: 25, lon: 121.5, altM: 10 });
    expect(points[2].altM).toBeNull();
    expect(points[1].t - points[0].t).toBe(10_000);
  });

  it('第一點對到開始時間，t 保持原檔間隔；10 倍速時每 1 秒送一點', () => {
    const fixes: GeoFix[] = [];
    const stop = gpxReplaySource(GPX, 10).watch((fix) => fixes.push(fix), vi.fn());
    const start = Date.now();

    expect(fixes).toHaveLength(1);
    expect(fixes[0].t).toBe(start);
    vi.advanceTimersByTime(1000);
    expect(fixes).toHaveLength(2);
    expect(fixes[1].t).toBe(start + 10_000);
    vi.advanceTimersByTime(1000);
    expect(fixes.map((fix) => fix.t)).toEqual([start, start + 10_000, start + 20_000]);
    stop();
  });

  it('停止後不再送點', () => {
    const onFix = vi.fn();
    const stop = gpxReplaySource(GPX, 1).watch(onFix, vi.fn());
    stop();
    vi.advanceTimersByTime(60_000);
    expect(onFix).toHaveBeenCalledTimes(1);
  });
});

import { describe, expect, it } from 'vitest';

import { gpsTrackSchema } from '@/types/api/activities';

import type { GeoFix } from './geo/locationSource';
import {
  addFix,
  checkLimits,
  emptyTrack,
  roundFix,
  startNewLeg,
  toUploadTrack,
  type LiveTrack,
} from './liveTrack';

const MIN = 60_000;
const T0 = Date.UTC(2026, 11, 13, 0, 0, 0);
// 緯度每 0.001 度約 111.2 m
const fix = (t: number, lat: number, extra: Partial<GeoFix> = {}): GeoFix => ({
  t,
  lat,
  lon: 121.5,
  altM: null,
  hAccM: 5,
  vAccM: null,
  speedMps: null,
  ...extra,
});
const feed = (track: LiveTrack, fixes: GeoFix[]) => fixes.reduce(addFix, track);

const byAlt = (alts: number[], from = 0) =>
  alts.map((altM, index) => fix(T0 + (from + index) * MIN, 25 + (from + index) * 0.001, { altM }));

describe('定位點四捨五入（NFR-REC-06）', () => {
  it('經緯度 7 位、高度與精度 1 位、速度 2 位', () => {
    expect(
      roundFix({
        t: T0,
        lat: 25.03412345678,
        lon: 121.56789012345,
        altM: 12.345,
        hAccM: 4.06,
        vAccM: null,
        speedMps: 2.3456,
      }),
    ).toEqual({
      t: T0,
      lat: 25.0341235,
      lon: 121.5678901,
      altM: 12.3,
      hAccM: 4.1,
      vAccM: null,
      speedMps: 2.35,
    });
  });
});

describe('精度封頂', () => {
  it('精度超過 1000 公尺時存成 999.9（上傳 API 只收小於 1000）', () => {
    const rounded = roundFix({ ...fix(T0, 25), hAccM: 1500, vAccM: 2000 });
    expect(rounded.hAccM).toBe(999.9);
    expect(rounded.vAccM).toBe(999.9);
  });
});

describe('距離與爬升', () => {
  it('依序累加兩點之間的距離', () => {
    const track = feed(emptyTrack(), [
      fix(T0, 25),
      fix(T0 + MIN, 25.001),
      fix(T0 + 2 * MIN, 25.002),
    ]);
    expect(track.distanceM).toBeGreaterThan(222);
    expect(track.distanceM).toBeLessThan(223);
    expect(track.points).toHaveLength(3);
  });

  it('AC-REC-19 暫停前最後一點與繼續後第一點之間不計距離', () => {
    let track = feed(emptyTrack(), [fix(T0, 25), fix(T0 + MIN, 25.001)]);
    // 暫停時走了約 200 m，繼續後的第一點不和暫停前相連
    track = startNewLeg(track);
    track = feed(track, [fix(T0 + 7 * MIN, 25.0028), fix(T0 + 8 * MIN, 25.0038)]);
    expect(track.distanceM).toBeGreaterThan(222);
    expect(track.distanceM).toBeLessThan(223);
  });

  it('水平精度差於 50 公尺的點不計距離，前後也不相連', () => {
    const track = feed(emptyTrack(), [
      fix(T0, 25),
      fix(T0 + MIN, 25.005, { hAccM: 80 }),
      fix(T0 + 2 * MIN, 25.006),
      fix(T0 + 3 * MIN, 25.007),
    ]);
    expect(Math.round(track.distanceM)).toBe(111);
  });

  it('晚到的舊定位點不計距離，下一點也不和它相連', () => {
    const track = feed(emptyTrack(), [
      fix(T0, 25),
      fix(T0 + MIN, 25.001),
      fix(T0 + 1000, 25),
      fix(T0 + 2 * MIN, 25.002),
      fix(T0 + 3 * MIN, 25.003),
    ]);
    expect(Math.round(track.distanceM)).toBe(222);
    expect(track.points).toHaveLength(5);
  });

  it('AC-REC-15 裝置沒有提供高度時爬升為 null', () => {
    const track = feed(emptyTrack(), [fix(T0, 25), fix(T0 + MIN, 25.001)]);
    expect(track.ascentM).toBeNull();
  });

  it('爬升以 10 公尺門檻累加上升高度，從最低點起算', () => {
    const track = feed(emptyTrack(), byAlt([10, 15, 8, 17, 19, 30, 29]));
    // 8 → 19 升 11 m 計入；19 → 30 升 11 m 計入
    expect(track.ascentM).toBe(22);
  });

  it('AC-REC-29 紀錄中高度在 100–108 m 抖動時爬升為 0', () => {
    const track = feed(emptyTrack(), byAlt([100, 108, 101, 107, 100, 108, 102, 100]));
    expect(track.ascentM).toBe(0);
  });

  it('暫停後從下一點重新起算參考高度', () => {
    const before = feed(emptyTrack(), byAlt([100, 105]));
    const after = feed(startNewLeg(before), byAlt([150, 155], 10));
    expect(after.ascentM).toBe(0);
  });
});

// 先移動 2 分鐘，之後每 10 秒一點停在原地
function idleFor(minutes: number) {
  let track = feed(emptyTrack(), [fix(T0, 25), fix(T0 + MIN, 25.001), fix(T0 + 2 * MIN, 25.002)]);
  for (let s = 10; s <= minutes * 60; s += 10) {
    track = addFix(track, fix(T0 + 2 * MIN + s * 1000, 25.002));
  }
  return track;
}

describe('閒置與上限（以定位點時間判斷）', () => {
  it('移動中不算閒置', () => {
    const track = idleFor(0);
    expect(track.idleSince).toBeNull();
    expect(checkLimits(track, T0, T0 + 2 * MIN)).toBeNull();
  });

  it('AC-REC-16 停在原地 30 分鐘時詢問，紀錄繼續', () => {
    expect(checkLimits(idleFor(29), T0, T0 + 31 * MIN)).toBeNull();
    const track = idleFor(30);
    expect(track.idleSince).toBe(T0 + 2 * MIN);
    expect(checkLimits(track, T0, T0 + 32 * MIN)).toEqual({ kind: 'ask' });
  });

  it('AC-REC-08 停在原地 60 分鐘時自動結束，結束時間為開始閒置的時間點', () => {
    expect(checkLimits(idleFor(60), T0, T0 + 62 * MIN)).toEqual({
      kind: 'idle_auto',
      endedAt: T0 + 2 * MIN,
    });
  });

  it('速度低於 1.5 km/h 也算閒置；裝置提供的速度優先', () => {
    let track = feed(emptyTrack(), [fix(T0, 25, { speedMps: 3 })]);
    track = addFix(track, fix(T0 + MIN, 25.001, { speedMps: 0.3 }));
    expect(track.idleSince).toBe(T0);
    track = addFix(track, fix(T0 + 2 * MIN, 25.002, { speedMps: 2 }));
    expect(track.idleSince).toBeNull();
  });

  it('暫停或繼續後重新計算閒置', () => {
    expect(startNewLeg(idleFor(20)).idleSince).toBeNull();
  });

  it('AC-REC-08 暫停 65 分鐘後繼續、第一點靜止：閒置從繼續後算起，不自動結束', () => {
    let track = feed(emptyTrack(), [fix(T0, 25), fix(T0 + 20 * MIN, 25.02, { speedMps: 3 })]);
    track = startNewLeg(track);
    track = startNewLeg(track);
    const resumedAt = T0 + 85 * MIN;
    track = addFix(track, fix(resumedAt, 25.02, { speedMps: 0 }));

    expect(track.idleSince).toBe(resumedAt);
    expect(checkLimits(track, T0, resumedAt + 1000)).toBeNull();
  });

  it('AC-REC-25 持續移動到開始後 12 小時自動結束，結束時間為開始後 12 小時', () => {
    const track = feed(emptyTrack(), [fix(T0 + 12 * 60 * MIN - 10_000, 25, { speedMps: 3 })]);
    expect(checkLimits(track, T0, T0 + 12 * 60 * MIN - 1)).toBeNull();
    expect(checkLimits(track, T0, T0 + 12 * 60 * MIN)).toEqual({
      kind: 'max_duration',
      endedAt: T0 + 12 * 60 * MIN,
    });
  });
});

describe('上傳格式', () => {
  it('轉成欄式陣列', () => {
    const track = feed(emptyTrack(), [fix(T0, 25, { altM: 1 }), fix(T0 + 1000, 25.001)]);
    expect(toUploadTrack(track.points)).toEqual({
      t: [T0, T0 + 1000],
      lat: [25, 25.001],
      lon: [121.5, 121.5],
      altM: [1, null],
      hAccM: [5, 5],
      vAccM: [null, null],
      speedMps: [null, null],
    });
  });

  // 後端要求 t 不遞減、為整數，精度與速度不為負；有一點不符合就整筆拒收，紀錄永遠寫不進去
  it('FR-REC-16 定位點晚到、時間倒退時，依時間排好再上傳', () => {
    const track = toUploadTrack([
      fix(T0, 25),
      fix(T0 + 2000, 25.002),
      fix(T0 + 1000, 25.001),
      fix(T0 + 3000, 25.003),
    ]);
    expect(track.t).toEqual([T0, T0 + 1000, T0 + 2000, T0 + 3000]);
    expect(track.lat).toEqual([25, 25.001, 25.002, 25.003]);
    expect(gpsTrackSchema.safeParse(track).success).toBe(true);
  });

  it('時間相同的點維持收到的順序', () => {
    const track = toUploadTrack([fix(T0, 25), fix(T0 + 1000, 25.001), fix(T0 + 1000, 25.002)]);
    expect(track.lat).toEqual([25, 25.001, 25.002]);
  });

  it('時間有小數時取整數；精度或速度為負時視為沒有提供', () => {
    const track = toUploadTrack([
      fix(T0 + 0.4, 25),
      fix(T0 + 1000.6, 25.001, { hAccM: -1, vAccM: -1, speedMps: -1 }),
    ]);
    expect(track.t).toEqual([T0, T0 + 1001]);
    expect(track.hAccM).toEqual([5, null]);
    expect(track.vAccM).toEqual([null, null]);
    expect(track.speedMps).toEqual([null, null]);
    expect(gpsTrackSchema.safeParse(track).success).toBe(true);
  });
});

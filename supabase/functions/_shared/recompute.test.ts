import { describe, expect, it, vi } from 'vitest';

import type { ComputeContext, DayActivity } from './activityStore.ts';
import { PARAMS_2026_12_03, PARAMS_2026_12_10 } from '../../tests/helpers/params.ts';
import type { ComputeActivity, ComputeInput, DayContext, ParamSet } from './compute.ts';
import { recomputeAffectedDays, recomputeBatch, recomputeDay } from './recompute.ts';

const paramSet = { version: '2026-12-03.1', params: {} } as ParamSet;
const paramSets = { [paramSet.version]: paramSet.params };

function activity(id: string, start: string, overrides: Partial<DayActivity> = {}): DayActivity {
  const startedAt = Date.parse(start);
  return {
    id,
    version: 3,
    type: 'run',
    source: 'gpx',
    localDate: start.slice(0, 10),
    startedAt,
    endedAt: startedAt + 30 * 60_000,
    elapsedSec: 1800,
    movingSec: 1800,
    distanceM: 5000,
    ascentM: 0,
    hasTrack: true,
    pauses: [],
    weightKgUsed: 60,
    paramsVersion: '2026-12-03.1',
    effortFinal: 7,
    ...overrides,
  };
}

/** 每筆努力值 10，並記下呼叫順序與當日已累計值 */
function fakeCompute() {
  const calls: { id: string; dayContext: DayContext; input: ComputeInput }[] = [];
  const compute: ComputeActivity = (input, set, dayContext) => {
    calls.push({ id: input.activityId, dayContext, input });
    return {
      paramsVersion: set.version,
      weightKgUsed: input.weightKg,
      kcal: 100,
      kcalByMet: {},
      kcalBreakdown: [],
      intensityMinutes: {},
      segments: [],
      effortFromSegments: 10,
      ascentBonus: 0,
      effortRaw: 10,
      dailyEffortBefore: dayContext.dailyEffortBefore,
      effortFinal: 10,
    };
  };
  return { compute, calls };
}

const loadTrack = vi.fn(async () => ({
  t: [],
  lat: [],
  lon: [],
  altM: [],
  hAccM: [],
  vAccM: [],
  speedMps: [],
}));

describe('recomputeDay', () => {
  it('recomputeDay writes recompute snapshots in start-time order', async () => {
    const { compute, calls } = fakeCompute();
    const early = activity('early', '2026-12-01T00:00:00Z');
    const edited = activity('edited', '2026-12-01T02:00:00Z');
    const later1 = activity('later1', '2026-12-01T04:00:00Z');
    const later2 = activity('later2', '2026-12-01T06:00:00Z');

    const results = await recomputeDay({
      paramSet,
      paramSets,
      weightKg: 70,
      // 故意打亂順序
      activities: [later2, edited, later1, early],
      fromStartedAt: edited.startedAt,
      primary: { activityId: 'edited', reason: 'edit' },
      loadTrack,
      compute,
    });

    expect(results.map((r) => [r.activityId, r.reason, r.expectedVersion])).toEqual([
      ['edited', 'edit', null],
      ['later1', 'recompute', 3],
      ['later2', 'recompute', 3],
    ]);
    // 較早的紀錄不重算，但它目前的努力值 7 計入當日累計
    expect(calls.map((c) => [c.id, c.dayContext.dailyEffortBefore])).toEqual([
      ['edited', 7],
      ['later1', 17],
      ['later2', 27],
    ]);
    // 重算沿用紀錄當下的體重（FR-KCAL-05），不用個人資料目前的 70 kg
    expect(calls.every((c) => c.input.weightKg === 60)).toBe(true);
  });

  it('AC-REC-19 passes the stored pauses of each record to the computation', async () => {
    const { compute, calls } = fakeCompute();
    const startedAt = Date.parse('2026-12-01T02:00:00Z');
    const pauses = [
      { from: startedAt + 10 * 60_000, to: startedAt + 15 * 60_000 },
      { from: startedAt + 20 * 60_000, to: startedAt + 25 * 60_000 },
    ];
    const paused = activity('paused', '2026-12-01T02:00:00Z', { source: 'web_gps', pauses });
    const plain = activity('plain', '2026-12-01T04:00:00Z');

    await recomputeDay({
      paramSet,
      paramSets,
      weightKg: 70,
      activities: [plain, paused],
      fromStartedAt: paused.startedAt,
      primary: { activityId: 'paused', reason: 'edit' },
      loadTrack,
      compute,
    });

    expect(calls.map((c) => [c.id, c.input.pauses])).toEqual([
      ['paused', pauses],
      ['plain', []],
    ]);
  });

  it('uses the profile weight for a record without a snapshot', async () => {
    const { compute, calls } = fakeCompute();
    const created = activity('new', '2026-12-01T02:00:00Z', { weightKgUsed: null, version: 0 });

    await recomputeDay({
      paramSet,
      paramSets,
      weightKg: 70,
      activities: [created],
      fromStartedAt: created.startedAt,
      primary: { activityId: 'new', reason: 'initial' },
      loadTrack,
      compute,
    });

    expect(calls[0].input.weightKg).toBe(70);
  });

  it('only loads tracks for records that have one', async () => {
    const { compute, calls } = fakeCompute();
    loadTrack.mockClear();
    const manual = activity('manual', '2026-12-01T02:00:00Z', {
      source: 'manual',
      hasTrack: false,
    });
    const gps = activity('gps', '2026-12-01T04:00:00Z');

    await recomputeDay({
      paramSet,
      paramSets,
      weightKg: 60,
      activities: [manual, gps],
      fromStartedAt: manual.startedAt,
      loadTrack,
      compute,
    });

    expect(loadTrack).toHaveBeenCalledTimes(1);
    expect(loadTrack).toHaveBeenCalledWith('gps');
    expect(calls.find((c) => c.id === 'manual')!.input.track).toBeNull();
  });
});

function contextFor(activities: DayActivity[]): ComputeContext {
  return { paramSet, paramSets, weightKg: 60, timezone: 'Asia/Taipei', activities };
}

describe('recomputeAffectedDays', () => {
  it('recomputeDay recomputes both days when the start time moves across days', async () => {
    const { compute } = fakeCompute();
    const moved = activity('moved', '2026-12-01T02:00:00Z');
    const day1Later = activity('day1-later', '2026-12-01T04:00:00Z');
    const day2Early = activity('day2-early', '2026-12-02T01:00:00Z');
    const day2Later = activity('day2-later', '2026-12-02T05:00:00Z');
    const days: Record<string, DayActivity[]> = {
      '2026-12-01': [moved, day1Later],
      '2026-12-02': [day2Early, day2Later],
    };
    const after = {
      ...moved,
      localDate: '2026-12-02',
      startedAt: Date.parse('2026-12-02T03:00:00Z'),
    };

    const { results, refreshDates } = await recomputeAffectedDays({
      change: {
        activityId: 'moved',
        before: { localDate: '2026-12-01', startedAt: moved.startedAt },
        after: { ...after, endedAt: after.startedAt + 30 * 60_000 },
        reason: 'edit',
      },
      loadContext: async (localDate) => contextFor(days[localDate]),
      loadTrack,
      compute,
    });

    expect(refreshDates).toEqual(['2026-12-01', '2026-12-02']);
    expect(results.map((r) => [r.activityId, r.reason])).toEqual([
      ['day1-later', 'recompute'],
      ['moved', 'edit'],
      ['day2-later', 'recompute'],
    ]);
  });

  it('recomputes the later records when a record leaves the day', async () => {
    const { compute, calls } = fakeCompute();
    const hidden = activity('hidden', '2026-12-01T02:00:00Z');
    const later = activity('later', '2026-12-01T04:00:00Z');

    const { results, refreshDates } = await recomputeAffectedDays({
      change: {
        activityId: 'hidden',
        before: { localDate: '2026-12-01', startedAt: hidden.startedAt },
        after: null,
        reason: 'edit',
      },
      loadContext: async () => contextFor([hidden, later]),
      loadTrack,
      compute,
    });

    expect(refreshDates).toEqual(['2026-12-01']);
    expect(results.map((r) => [r.activityId, r.reason])).toEqual([['later', 'recompute']]);
    expect(calls[0].dayContext.dailyEffortBefore).toBe(0);
  });
});

describe('recomputeBatch（79-history-filter-api「批次重算以 recomputeAffectedDays 的多筆版本計算」）', () => {
  it('removes two records of the same day together and recomputes the day once', async () => {
    const { compute, calls } = fakeCompute();
    const first = activity('first', '2026-12-01T02:00:00Z');
    const second = activity('second', '2026-12-01T03:00:00Z');
    const later = activity('later', '2026-12-01T04:00:00Z');
    const loadContext = vi.fn(async () => contextFor([first, second, later]));

    const { results, refreshDates } = await recomputeBatch({
      changes: [first, second].map((item) => ({
        activityId: item.id,
        before: { localDate: item.localDate, startedAt: item.startedAt },
        after: null,
        reason: 'recompute' as const,
      })),
      loadContext,
      loadTrack,
      compute,
    });

    expect(loadContext).toHaveBeenCalledTimes(1);
    expect(refreshDates).toEqual(['2026-12-01']);
    expect(results.map((r) => [r.activityId, r.reason, r.expectedVersion])).toEqual([
      ['later', 'recompute', 3],
    ]);
    expect(calls[0].dayContext.dailyEffortBefore).toBe(0);
  });

  it('adds restored records back as primaries without a version check', async () => {
    const { compute, calls } = fakeCompute();
    const kept = activity('kept', '2026-12-01T01:00:00Z');
    const restoredA = activity('a', '2026-12-01T02:00:00Z');
    const restoredB = activity('b', '2026-12-02T02:00:00Z');
    const days: Record<string, DayActivity[]> = { '2026-12-01': [kept], '2026-12-02': [] };

    const { results, refreshDates } = await recomputeBatch({
      changes: [restoredA, restoredB].map((item) => ({
        activityId: item.id,
        before: null,
        after: item,
        reason: 'recompute' as const,
      })),
      loadContext: async (localDate) => contextFor(days[localDate]),
      loadTrack,
      compute,
    });

    expect(refreshDates).toEqual(['2026-12-01', '2026-12-02']);
    expect(results.map((r) => [r.activityId, r.expectedVersion])).toEqual([
      ['a', null],
      ['b', null],
    ]);
    // kept 較早，不重算，努力值沿用 7
    expect(calls[0].dayContext.dailyEffortBefore).toBe(7);
  });
});

/** 手動跑步：minutes 分鐘、8 km/h（係數 2.0、MET 8.0） */
function manualRun(
  id: string,
  start: string,
  minutes: number,
  overrides: Partial<DayActivity> = {},
) {
  return activity(id, start, {
    source: 'manual',
    hasTrack: false,
    elapsedSec: minutes * 60,
    movingSec: minutes * 60,
    endedAt: Date.parse(start) + minutes * 60_000,
    distanceM: (8000 / 60) * minutes,
    ...overrides,
  });
}

const latestContext = (activities: DayActivity[]): ComputeContext => ({
  paramSet: PARAMS_2026_12_10,
  paramSets: {
    [PARAMS_2026_12_03.version]: PARAMS_2026_12_03.params,
    [PARAMS_2026_12_10.version]: PARAMS_2026_12_10.params,
  },
  weightKg: 65,
  timezone: 'Asia/Taipei',
  activities,
});

describe('recompute keeps the snapshot parameter version and weight', () => {
  it('AC-KCAL-06 recomputation keeps the 60 kg snapshot weight after the profile changed to 65 kg', async () => {
    const old = manualRun('old', '2026-12-01T02:00:00Z', 30, { weightKgUsed: 60 });
    const { results } = await recomputeAffectedDays({
      change: {
        activityId: 'old',
        before: { localDate: old.localDate, startedAt: old.startedAt },
        after: { ...old, type: 'walk', distanceM: 2750 },
        reason: 'edit',
      },
      loadContext: async () => latestContext([old]),
      loadTrack,
    });

    expect(results[0].computation.weightKgUsed).toBe(60);
    // 健走 5.5 km/h 30 分鐘：4.3 × 60 × 0.5
    expect(results[0].computation.kcal).toBe(129);
  });

  it('AC-KCAL-08 recomputation keeps parameter version 1 while new records use version 2', async () => {
    const old = manualRun('old', '2026-12-01T02:00:00Z', 30, {
      paramsVersion: PARAMS_2026_12_03.version,
    });
    const edited = await recomputeAffectedDays({
      change: {
        activityId: 'old',
        before: { localDate: old.localDate, startedAt: old.startedAt },
        after: { ...old, type: 'walk', distanceM: 2750 },
        reason: 'edit',
      },
      loadContext: async () => latestContext([old]),
      loadTrack,
    });
    expect(edited.results[0].computation.paramsVersion).toBe(PARAMS_2026_12_03.version);

    const created = manualRun('new', '2026-12-01T05:00:00Z', 30, {
      paramsVersion: null,
      weightKgUsed: null,
    });
    const added = await recomputeAffectedDays({
      change: { activityId: 'new', before: null, after: created, reason: 'initial' },
      loadContext: async () => latestContext([old]),
      loadTrack,
    });
    expect(added.results.map((r) => [r.activityId, r.computation.paramsVersion])).toEqual([
      ['new', PARAMS_2026_12_10.version],
    ]);
    expect(added.results[0].computation.weightKgUsed).toBe(65);
  });

  it('throws when a snapshot refers to a parameter version that is not loaded', async () => {
    const old = manualRun('old', '2026-12-01T02:00:00Z', 30, { paramsVersion: '2025-01-01.1' });

    await expect(
      recomputeDay({
        ...latestContext([old]),
        fromStartedAt: old.startedAt,
        loadTrack,
      }),
    ).rejects.toThrow('2025-01-01.1');
  });
});

/** 1 小時、每秒一點、9 km/h 的軌跡 */
function hourTrack(startedAt: number) {
  const t: number[] = [];
  const lat: number[] = [];
  for (let s = 0; s <= 3600; s += 1) {
    t.push(startedAt + s * 1000);
    lat.push((s * 2.5) / 111_195);
  }
  const nulls = t.map(() => null);
  return {
    t,
    lat,
    lon: t.map(() => 0),
    altM: t.map(() => 0),
    hAccM: nulls,
    vAccM: nulls,
    speedMps: nulls,
  };
}

describe('recompute with the real computation', () => {
  // 各 45 分鐘 8 km/h 跑步：原始努力值 90；排在第二筆時 60 + 30 ÷ 2 = 75
  const early = manualRun('early', '2026-12-01T01:00:00Z', 45, { effortFinal: 90 });
  const later = manualRun('later', '2026-12-01T04:00:00Z', 45, { effortFinal: 75 });

  it('AC-EFF-04 deleting the earlier record recomputes the later one', async () => {
    const { results } = await recomputeAffectedDays({
      change: {
        activityId: 'early',
        before: { localDate: early.localDate, startedAt: early.startedAt },
        after: null,
        reason: 'edit',
      },
      loadContext: async () => latestContext([early, later]),
      loadTrack,
    });

    expect(results.map((r) => [r.activityId, r.reason])).toEqual([['later', 'recompute']]);
    expect(results[0].computation.dailyEffortBefore).toBe(0);
    expect(results[0].computation.effortFinal).toBe(90);
  });

  it('AC-EFF-06 unhiding the earlier record recomputes the later one', async () => {
    const { results } = await recomputeAffectedDays({
      change: { activityId: 'early', before: null, after: early, reason: 'recompute' },
      // 隱藏中的紀錄不在當日計入的清單
      loadContext: async () => latestContext([{ ...later, effortFinal: 90 }]),
      loadTrack,
    });

    expect(results.map((r) => [r.activityId, r.reason])).toEqual([
      ['early', 'recompute'],
      ['later', 'recompute'],
    ]);
    expect(results[1].computation.dailyEffortBefore).toBe(90);
    expect(results[1].computation.effortFinal).toBe(75);
  });

  it('NFR-EFF-02 recomputing a day of six one-hour tracks takes no more than 1 second', async () => {
    const activities = Array.from({ length: 6 }, (_, i) =>
      activity(`gps-${i}`, `2026-12-01T0${i}:00:00Z`, {
        endedAt: Date.parse(`2026-12-01T0${i}:00:00Z`) + 3_600_000,
        elapsedSec: 3600,
        movingSec: 3600,
      }),
    );
    const tracks = new Map(activities.map((a) => [a.id, hourTrack(a.startedAt)]));

    const started = performance.now();
    const results = await recomputeDay({
      ...latestContext(activities),
      fromStartedAt: 0,
      loadTrack: async (id) => tracks.get(id)!,
    });
    const elapsedMs = performance.now() - started;

    expect(results).toHaveLength(6);
    expect(elapsedMs).toBeLessThan(1000);
  });
});

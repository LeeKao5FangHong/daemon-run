import { describe, expect, it, vi } from 'vitest';

import type { ComputeContext, DayActivity } from './activityStore.ts';
import type { ComputeActivity, ComputeInput, DayContext, ParamSet } from './compute.ts';
import { recomputeAffectedDays, recomputeBatch, recomputeDay } from './recompute.ts';

const paramSet = { version: '2026-12-03.1', params: {} } as ParamSet;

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
    weightKgUsed: 60,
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

  it('uses the profile weight for a record without a snapshot', async () => {
    const { compute, calls } = fakeCompute();
    const created = activity('new', '2026-12-01T02:00:00Z', { weightKgUsed: null, version: 0 });

    await recomputeDay({
      paramSet,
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
  return { paramSet, weightKg: 60, timezone: 'Asia/Taipei', activities };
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

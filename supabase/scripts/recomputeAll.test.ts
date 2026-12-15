import { describe, expect, it, vi } from 'vitest';

import type {
  ComputeContext,
  DayActivity,
  ResultWrite,
} from '../functions/_shared/activityStore.ts';
import { EndpointError } from '../functions/_shared/errors.ts';
import { PARAMS_2026_12_03, PARAMS_2026_12_10 } from '../tests/helpers/params.ts';
import { recomputeAll, type RecomputeAllStore, type UserDay } from './recomputeAll.ts';

function manualRun(id: string, start: string, effortFinal: number): DayActivity {
  const startedAt = Date.parse(start);
  return {
    id,
    version: 2,
    type: 'run',
    source: 'manual',
    localDate: start.slice(0, 10),
    startedAt,
    endedAt: startedAt + 30 * 60_000,
    elapsedSec: 1800,
    movingSec: 1800,
    distanceM: 4000,
    ascentM: null,
    hasTrack: false,
    pauses: [],
    weightKgUsed: 60,
    // 暫時實作留下的快照：版本為初版
    paramsVersion: PARAMS_2026_12_03.version,
    effortFinal,
  };
}

function contextOf(activities: DayActivity[]): ComputeContext {
  return {
    paramSet: PARAMS_2026_12_10,
    paramSets: {
      [PARAMS_2026_12_03.version]: PARAMS_2026_12_03.params,
      [PARAMS_2026_12_10.version]: PARAMS_2026_12_10.params,
    },
    weightKg: 70,
    timezone: 'Asia/Taipei',
    activities,
  };
}

function fakeStore(days: Record<string, DayActivity[]>, conflictDates: string[] = []) {
  const saved: { day: UserDay; results: ResultWrite[] }[] = [];
  const store: RecomputeAllStore = {
    listDays: async () =>
      Object.keys(days).flatMap((localDate) => [
        { userId: 'u1', localDate },
        // 同一天的多筆紀錄會列出重複的日期
        { userId: 'u1', localDate },
      ]),
    loadContext: vi.fn(async (day: UserDay) => contextOf(days[day.localDate])),
    loadTrack: () => async () => null,
    save: async (day, results) => {
      if (conflictDates.includes(day.localDate)) throw new EndpointError('conflict');
      saved.push({ day, results });
    },
  };
  return { store, saved };
}

describe('recomputeAll', () => {
  it('recomputes every record of each day once with the snapshot version and weight', async () => {
    const { store, saved } = fakeStore({
      '2026-12-01': [
        manualRun('a', '2026-12-01T01:00:00Z', 0),
        manualRun('b', '2026-12-01T03:00:00Z', 0),
      ],
      '2026-12-02': [manualRun('c', '2026-12-02T01:00:00Z', 0)],
    });

    const report = await recomputeAll(store);

    expect(store.loadContext).toHaveBeenCalledTimes(2);
    expect(report).toEqual({ days: 2, activities: 3, skipped: [] });
    const results = saved.flatMap((entry) => entry.results);
    expect(results.map((r) => [r.activityId, r.reason])).toEqual([
      ['a', 'recompute'],
      ['b', 'recompute'],
      ['c', 'recompute'],
    ]);
    // 沿用快照的版本與 60 kg，不用最新版本與個人資料的 70 kg
    expect(results.every((r) => r.computation.paramsVersion === PARAMS_2026_12_03.version)).toBe(
      true,
    );
    expect(results.every((r) => r.computation.weightKgUsed === 60)).toBe(true);
    // 暫時實作的努力值 0 換成新公式：第二筆以第一筆的 60 為當日已累計
    expect(results.map((r) => r.computation.dailyEffortBefore)).toEqual([0, 60, 0]);
    expect(results[0].computation.kcal).toBe(240);
  });

  it('skips a day that hits a version conflict and reports it', async () => {
    const { store, saved } = fakeStore(
      {
        '2026-12-01': [manualRun('a', '2026-12-01T01:00:00Z', 0)],
        '2026-12-02': [manualRun('b', '2026-12-02T01:00:00Z', 0)],
      },
      ['2026-12-01'],
    );

    const report = await recomputeAll(store);

    expect(report.skipped).toEqual([{ userId: 'u1', localDate: '2026-12-01', reason: 'conflict' }]);
    expect(report.days).toBe(1);
    expect(saved.map((entry) => entry.day.localDate)).toEqual(['2026-12-02']);
  });
});

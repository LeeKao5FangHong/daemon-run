import { describe, expect, it } from 'vitest';

import {
  findBrokenRecords,
  type PersonalRecords,
  type RecordCandidate,
} from './personalRecords.ts';

const NONE: PersonalRecords = {
  longestDistance: null,
  longestDuration: null,
  largestAscent: null,
  fastest5kRun: null,
  currentStreakWeeks: 0,
  longestStreakWeeks: 0,
};

const record = (value: number) => ({ activityId: 'a', value });

const walk = (overrides: Partial<RecordCandidate> = {}): RecordCandidate => ({
  type: 'walk',
  elapsedSec: 3000,
  movingSec: 3000,
  distanceM: 3000,
  ascentM: 0,
  ...overrides,
});

describe('findBrokenRecords', () => {
  it('AC-TRD-08 the first record is not a broken record', () => {
    expect(findBrokenRecords(NONE, walk())).toEqual([]);
    expect(
      findBrokenRecords(NONE, walk({ type: 'run', distanceM: 10_000, movingSec: 3000 })),
    ).toEqual([]);
  });

  it('AC-TRD-04 a 12 km record breaks a 10 km longest distance', () => {
    const before = { ...NONE, longestDistance: record(10_000) };

    expect(findBrokenRecords(before, walk({ distanceM: 12_000 }))).toEqual(['longestDistance']);
  });

  it('FR-TRD-05 only a strictly better value breaks a record', () => {
    const before = { ...NONE, longestDistance: record(10_000), longestDuration: record(3000) };

    expect(findBrokenRecords(before, walk({ distanceM: 10_000, elapsedSec: 3000 }))).toEqual([]);
  });

  it('FR-TRD-04 the fastest 5 km uses the average pace of runs of at least 5 km', () => {
    const before = { ...NONE, fastest5kRun: record(1800) };
    const run = (distanceM: number, movingSec: number) =>
      walk({ type: 'run', distanceM, movingSec });

    // 10 km 用 3000 秒 → 5 公里換算 1500 秒，比 1800 快
    expect(findBrokenRecords(before, run(10_000, 3000))).toEqual(['fastest5kRun']);
    // 不到 5 公里的跑步不列入
    expect(findBrokenRecords(before, run(4000, 600))).toEqual([]);
    // 健走不列入
    expect(findBrokenRecords(before, walk({ distanceM: 10_000, movingSec: 3000 }))).toEqual([]);
  });
});

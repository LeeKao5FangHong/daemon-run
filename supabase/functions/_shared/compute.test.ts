import { describe, expect, it } from 'vitest';

import { computeActivity, evaluateBadges, type ComputeInput, type ParamSet } from './compute.ts';

const paramSet: ParamSet = {
  version: '2026-12-03.1',
  params: {
    segmentSec: 60,
    minDurationSec: 600,
    speedBands: { walk: [], run: [], ride: [] },
    ascentBonus: { perAscentM: 10, effort: 1 },
    dailySoftCap: { threshold: 150, overflowFactor: 0.5 },
    overSpeedKmh: { walk: 9, run: 25, ride: 60 },
    idleSpeedKmh: 1.5,
    idlePromptSec: 1800,
    idleAutoEndSec: 3600,
  },
};

const input: ComputeInput = {
  activityId: '00000000-0000-0000-0000-000000000001',
  type: 'run',
  source: 'manual',
  startedAt: Date.parse('2026-12-01T10:00:00Z'),
  endedAt: Date.parse('2026-12-01T10:30:00Z'),
  elapsedSec: 1800,
  movingSec: 1800,
  distanceM: 5000,
  ascentM: null,
  weightKg: 60,
  track: null,
};

describe('computeActivity', () => {
  it('computeActivity stub returns a complete ComputationResult', () => {
    const result = computeActivity(input, paramSet, { dailyEffortBefore: 12 });

    expect(result).toEqual({
      paramsVersion: '2026-12-03.1',
      weightKgUsed: 60,
      kcal: 150,
      kcalByMet: {},
      intensityMinutes: {},
      segments: [
        {
          idx: 0,
          startT: input.startedAt,
          endT: input.endedAt,
          durationSec: 1800,
          distanceM: 5000,
          ascentM: 0,
          avgSpeedMps: 2.778,
          status: 'counted',
          coef: 0,
          effort: 0,
        },
      ],
      effortFromSegments: 0,
      ascentBonus: 0,
      effortRaw: 0,
      dailyEffortBefore: 12,
      effortFinal: 0,
    });
  });
});

describe('evaluateBadges', () => {
  it('evaluateBadges stub grants nothing', async () => {
    await expect(evaluateBadges('user-id', 'activity-id')).resolves.toEqual([]);
  });
});

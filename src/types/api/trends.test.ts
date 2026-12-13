import { describe, expect, it } from 'vitest';

import { trendSummaryQuerySchema } from './trends';

describe('trendSummaryQuerySchema（FR-TRD-01、07）', () => {
  it.each([
    ['week', true],
    ['month', true],
    ['year', true],
    ['day', false],
    ['', false],
  ])('FR-TRD-07 trend summary query accepts year：%s', (period, ok) => {
    expect(trendSummaryQuerySchema.safeParse({ period, anchorDate: '2026-06-15' }).success).toBe(
      ok,
    );
  });
});

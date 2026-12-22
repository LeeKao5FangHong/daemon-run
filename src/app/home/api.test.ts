import { afterEach, describe, expect, it, vi } from 'vitest';

import { loadSampleHome } from './api';
import { getWeekProgress } from './progress';

// 範例資料的本週達成日不能出現在未來
describe('範例首頁資料', () => {
  afterEach(() => vi.useRealTimers());

  it.each([
    ['週一', '2026-12-21T04:00:00Z', 0],
    ['週三', '2026-12-23T04:00:00Z', 2],
    ['週日', '2026-12-27T04:00:00Z', 3],
  ])('%s：本週達成日只在今天以前', async (_name, at, count) => {
    vi.useFakeTimers({ now: Date.parse(at) });
    const { activities, dailyGoal } = await loadSampleHome();

    const days = getWeekProgress(activities, dailyGoal, Date.now());

    expect(days).toHaveLength(count);
    for (const { date } of days)
      expect(Date.parse(`${date}T00:00:00+08:00`)).toBeLessThan(Date.now());
  });
});

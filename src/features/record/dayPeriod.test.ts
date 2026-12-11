import { describe, expect, it } from 'vitest';

import { dayPeriod } from './dayPeriod';

describe('dayPeriod（瀏覽器當地時間，含下限、不含上限）', () => {
  it.each([
    [6, 59, 'night'],
    [7, 0, 'day'],
    [15, 29, 'day'],
    [15, 30, 'dusk'],
    [18, 59, 'dusk'],
    [19, 0, 'night'],
  ])('%i:%i 是 %s', (hour, minute, period) => {
    expect(dayPeriod(new Date(2026, 11, 10, hour, minute).getTime())).toBe(period);
  });
});

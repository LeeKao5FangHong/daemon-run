import { describe, expect, it } from 'vitest';

import { formatDateTime, getBrowserTimeZone, listTimeZones, toLocalDate } from './timezone';

// 2026-12-06T16:30:00Z
const EPOCH_MS = Date.UTC(2026, 11, 6, 16, 30);

describe('formatDateTime、toLocalDate', () => {
  it('NFR-COM-10 UTC 時間依 Asia/Taipei 顯示，跨日歸到當地的隔天', () => {
    expect(formatDateTime(EPOCH_MS, 'Asia/Taipei')).toBe('2026-12-07 00:30');
    expect(toLocalDate(EPOCH_MS, 'Asia/Taipei')).toBe('2026-12-07');
  });

  it('NFR-COM-10 同一個時間在 UTC 仍是前一天', () => {
    expect(formatDateTime(EPOCH_MS, 'UTC')).toBe('2026-12-06 16:30');
    expect(toLocalDate(EPOCH_MS, 'UTC')).toBe('2026-12-06');
  });

  it('午夜顯示 00 而不是 24', () => {
    expect(formatDateTime(Date.UTC(2026, 11, 6, 16, 0), 'Asia/Taipei')).toBe('2026-12-07 00:00');
  });

  it('不認得的時區丟出 RangeError', () => {
    expect(() => toLocalDate(EPOCH_MS, 'Not/AZone')).toThrow(RangeError);
  });
});

describe('getBrowserTimeZone、listTimeZones', () => {
  it('瀏覽器時區在時區清單中', () => {
    const timeZones = listTimeZones();
    expect(timeZones).toContain('Asia/Taipei');
    expect(timeZones.length).toBeGreaterThan(0);
    expect(typeof getBrowserTimeZone()).toBe('string');
  });
});

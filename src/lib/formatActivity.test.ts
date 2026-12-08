import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  formatDate,
  formatDateTimeRange,
  formatDistanceKm,
  formatKcal,
  formatPace,
  formatSpeedKmh,
  formatTimeRange,
} from './formatActivity';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('AC-HIST-01 紀錄的顯示格式', () => {
  it('距離為公里 2 位小數', () => {
    expect(formatDistanceKm(4800)).toBe('4.80');
    expect(formatDistanceKm(86400)).toBe('86.40');
    expect(formatDistanceKm(null)).toBeNull();
  });

  it('熱量四捨五入為整數', () => {
    expect(formatKcal(257.6)).toBe('258');
    expect(formatKcal(102)).toBe('102');
  });

  it('配速寫成 分\'秒"，進位到整分鐘', () => {
    expect(formatPace(2.5)).toBe('6\'40"');
    // 每公里 359.6 秒，四捨五入後是 6 分整，不是 5 分 60 秒
    expect(formatPace(1000 / 359.6)).toBe('6\'00"');
    expect(formatPace(null)).toBeNull();
    expect(formatPace(0)).toBeNull();
  });

  it('速度為 km/h 1 位小數', () => {
    expect(formatSpeedKmh(5)).toBe('18.0');
    expect(formatSpeedKmh(null)).toBeNull();
  });

  it('日期與起訖時間依指定時區', () => {
    const start = Date.parse('2026-12-14T23:49:00Z');
    const end = Date.parse('2026-12-15T07:48:00Z');

    expect(formatDateTimeRange(start, end, 'Asia/Taipei')).toBe('2026.12.15｜07:49 - 15:48');
    expect(formatDate(start, 'Asia/Taipei')).toBe('2026.12.15');
    expect(formatTimeRange(start, end, 'Asia/Taipei')).toBe('07:49 - 15:48');
    expect(formatDateTimeRange(start, end, 'UTC')).toBe('2026.12.14｜23:49 - 07:48');
  });

  it('沒指定時區時用執行環境時區，午夜寫成 00', () => {
    vi.stubEnv('TZ', 'America/New_York');
    const start = Date.parse('2026-12-15T05:00:00Z');
    const end = Date.parse('2026-12-15T05:30:00Z');

    expect(formatDateTimeRange(start, end)).toBe('2026.12.15｜00:00 - 00:30');
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  formatAscentM,
  formatDate,
  formatDateTime,
  formatDateTimeRange,
  formatDistanceKm,
  formatDuration,
  formatKcal,
  formatMinutes,
  formatPace,
  formatSpeedBand,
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

  it('單一時刻寫成 日期｜時間', () => {
    expect(formatDateTime(Date.parse('2026-12-10T23:46:00Z'), 'Asia/Taipei')).toBe(
      '2026.12.11｜07:46',
    );
  });

  it('沒指定時區時用執行環境時區，午夜寫成 00', () => {
    vi.stubEnv('TZ', 'America/New_York');
    const start = Date.parse('2026-12-15T05:00:00Z');
    const end = Date.parse('2026-12-15T05:30:00Z');

    expect(formatDateTimeRange(start, end)).toBe('2026.12.15｜00:00 - 00:30');
  });
});

describe('AC-DTL-01 詳情的顯示格式', () => {
  it('時間寫成 時:分:秒', () => {
    expect(formatDuration(1920)).toBe('0:32:00');
    expect(formatDuration(1800)).toBe('0:30:00');
    expect(formatDuration(3725)).toBe('1:02:05');
  });

  it('爬升為整數公尺，沒有資料回傳 null', () => {
    expect(formatAscentM(35.4)).toBe('35');
    expect(formatAscentM(null)).toBeNull();
  });

  it('區間分鐘數整數不帶小數，否則 1 位', () => {
    expect(formatMinutes(1200)).toBe('20');
    expect(formatMinutes(600)).toBe('10');
    expect(formatMinutes(90)).toBe('1.5');
  });

  it('速度區間依上下限分成三種', () => {
    expect(formatSpeedBand(null, 9)).toEqual({ kind: 'below', maxKmh: 9 });
    expect(formatSpeedBand(12, null)).toEqual({ kind: 'above', minKmh: 12 });
    expect(formatSpeedBand(9, 12)).toEqual({ kind: 'between', minKmh: 9, maxKmh: 12 });
  });
});

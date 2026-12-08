import { describe, expect, it } from 'vitest';

import {
  formatDistance,
  formatPace,
  formatSpeed,
  formatWeight,
  kgToLb,
  lbToKg,
  roundToTenth,
} from './units';

describe('formatDistance', () => {
  it('AC-PROF-04 5 km 在英制顯示 3.11 mi，公制顯示 5.00 km', () => {
    expect(formatDistance(5000, 'imperial')).toEqual({ value: '3.11', unit: 'mi' });
    expect(formatDistance(5000, 'metric')).toEqual({ value: '5.00', unit: 'km' });
  });

  it('沒有距離時回傳 null，由 StatValue 顯示「—」', () => {
    expect(formatDistance(null, 'metric')).toBeNull();
    expect(formatDistance(undefined, 'imperial')).toBeNull();
  });

  it('距離為 0 時照實顯示', () => {
    expect(formatDistance(0, 'metric')).toEqual({ value: '0.00', unit: 'km' });
  });
});

describe('formatPace', () => {
  it('AC-PROF-04 英制配速以「/mi」顯示', () => {
    expect(formatPace(1000 / 360, 'imperial')).toEqual({ value: `9'39"`, unit: '/mi' });
  });

  it('公制配速以「/km」顯示，秒數補兩位', () => {
    expect(formatPace(1000 / 360, 'metric')).toEqual({ value: `6'00"`, unit: '/km' });
    expect(formatPace(1000 / 305, 'metric')).toEqual({ value: `5'05"`, unit: '/km' });
  });

  it('秒數四捨五入後進位到分鐘，不顯示 60 秒', () => {
    // 每公里 359.6 秒 → 6'00"
    expect(formatPace(1000 / 359.6, 'metric')?.value).toBe(`6'00"`);
  });

  it('沒有速度或速度為 0 時回傳 null', () => {
    expect(formatPace(null, 'metric')).toBeNull();
    expect(formatPace(0, 'metric')).toBeNull();
  });
});

describe('formatSpeed', () => {
  it('公制顯示 km/h、英制顯示 mph，小數 1 位', () => {
    expect(formatSpeed(20 / 3.6, 'metric')).toEqual({ value: '20.0', unit: 'km/h' });
    expect(formatSpeed(20 / 3.6, 'imperial')).toEqual({ value: '12.4', unit: 'mph' });
  });

  it('沒有速度時回傳 null', () => {
    expect(formatSpeed(undefined, 'imperial')).toBeNull();
  });
});

describe('formatWeight', () => {
  it('公制顯示 kg、英制顯示 lb，小數 1 位', () => {
    expect(formatWeight(60, 'metric')).toEqual({ value: '60.0', unit: 'kg' });
    expect(formatWeight(60, 'imperial')).toEqual({ value: '132.3', unit: 'lb' });
  });

  it('沒有體重時回傳 null', () => {
    expect(formatWeight(null, 'metric')).toBeNull();
  });
});

describe('kgToLb、lbToKg、roundToTenth', () => {
  it('互為反函式', () => {
    expect(lbToKg(kgToLb(68))).toBeCloseTo(68, 10);
  });

  it('1 lb = 0.45359237 kg', () => {
    expect(lbToKg(1)).toBe(0.45359237);
  });

  it('四捨五入到小數 1 位', () => {
    expect(roundToTenth(68.04)).toBe(68);
    expect(roundToTenth(68.05)).toBe(68.1);
    expect(roundToTenth(132.277)).toBe(132.3);
  });
});

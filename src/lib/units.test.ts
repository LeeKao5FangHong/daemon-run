import { describe, expect, it } from 'vitest';

import { formatDistance, formatPace, formatSpeed, formatWeight, kgToLb, lbToKg } from './units';

describe('formatDistance', () => {
  it('AC-PROF-04 5 km 在英制顯示 3.11 mi，公制顯示 5.00 km', () => {
    expect(formatDistance(5000, 'imperial')).toBe('3.11 mi');
    expect(formatDistance(5000, 'metric')).toBe('5.00 km');
  });

  it('沒有距離時顯示「—」，不顯示 0', () => {
    expect(formatDistance(null, 'metric')).toBe('—');
    expect(formatDistance(undefined, 'imperial')).toBe('—');
  });

  it('距離為 0 時照實顯示', () => {
    expect(formatDistance(0, 'metric')).toBe('0.00 km');
  });
});

describe('formatPace', () => {
  it('AC-PROF-04 英制配速以「/mi」顯示', () => {
    expect(formatPace(1000 / 360, 'imperial')).toBe(`9'39" /mi`);
  });

  it('公制配速以「/km」顯示，秒數補兩位', () => {
    expect(formatPace(1000 / 360, 'metric')).toBe(`6'00" /km`);
    expect(formatPace(1000 / 305, 'metric')).toBe(`5'05" /km`);
  });

  it('秒數四捨五入後進位到分鐘，不顯示 60 秒', () => {
    // 每公里 359.6 秒 → 6'00"
    expect(formatPace(1000 / 359.6, 'metric')).toBe(`6'00" /km`);
  });

  it('沒有速度或速度為 0 時顯示「—」', () => {
    expect(formatPace(null, 'metric')).toBe('—');
    expect(formatPace(0, 'metric')).toBe('—');
  });
});

describe('formatSpeed', () => {
  it('公制顯示 km/h、英制顯示 mph，小數 1 位', () => {
    expect(formatSpeed(20 / 3.6, 'metric')).toBe('20.0 km/h');
    expect(formatSpeed(20 / 3.6, 'imperial')).toBe('12.4 mph');
  });

  it('沒有速度時顯示「—」', () => {
    expect(formatSpeed(undefined, 'imperial')).toBe('—');
  });
});

describe('formatWeight', () => {
  it('公制顯示 kg、英制顯示 lb，小數 1 位', () => {
    expect(formatWeight(60, 'metric')).toBe('60.0 kg');
    expect(formatWeight(60, 'imperial')).toBe('132.3 lb');
  });

  it('沒有體重時顯示「—」', () => {
    expect(formatWeight(null, 'metric')).toBe('—');
  });
});

describe('kgToLb、lbToKg', () => {
  it('互為反函式', () => {
    expect(lbToKg(kgToLb(68))).toBeCloseTo(68, 10);
  });

  it('1 lb = 0.45359237 kg', () => {
    expect(lbToKg(1)).toBe(0.45359237);
  });
});

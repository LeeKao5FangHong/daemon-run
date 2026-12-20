import { renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { recordDailyGoalChange, useDailyGoal } from './dailyGoal';

// 台灣時間 2026-12-23（週三）
const WED = Date.parse('2026-12-23T12:00:00+08:00');
const WED_END = Date.parse('2026-12-23T23:59:59+08:00');
const THU = Date.parse('2026-12-24T00:00:00+08:00');

const read = (saved: number | null, at: number) =>
  renderHook(() => useDailyGoal('u1', saved, at)).result.current.minutes;

afterEach(() => localStorage.clear());

it('第一次設定立即生效', () => {
  recordDailyGoalChange('u1', null, 30, WED);
  expect(read(30, WED)).toBe(30);
});

it('再次修改隔天 00:00 起生效，同一天改幾次都保留原本的值', () => {
  recordDailyGoalChange('u1', 30, 45, WED);
  recordDailyGoalChange('u1', 45, 60, WED);
  expect(read(60, WED_END)).toBe(30);
  expect(read(60, THU)).toBe(60);
});

it('取消目標也是隔天生效，之後再設定不算第一次', () => {
  recordDailyGoalChange('u1', 30, null, WED);
  expect(read(null, WED_END)).toBe(30);
  expect(read(null, THU)).toBeNull();
  recordDailyGoalChange('u1', null, 20, THU);
  expect(read(20, THU)).toBeNull();
});

it('改回原本的值就取消待生效', () => {
  recordDailyGoalChange('u1', 30, 45, WED);
  recordDailyGoalChange('u1', 45, 30, WED);
  expect(read(30, WED)).toBe(30);
  expect(read(30, THU)).toBe(30);
});

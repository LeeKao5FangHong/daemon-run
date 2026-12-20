import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { weekStartOf } from '@/lib/week';

import { setWeeklyGoal, useWeeklyGoal } from './weeklyGoal';

// 2026-12-09（週三）與下一個週日，台灣時間
const WED = Date.parse('2026-12-09T20:00:00+08:00');
const NEXT_SUN = Date.parse('2026-12-13T00:00:00+08:00');
const read = (at: number) => renderHook(() => useWeeklyGoal('u1', at)).result.current;

afterEach(() => localStorage.clear());

describe('每週運動次數', () => {
  it('一週從週日開始（台灣時間）', () => {
    expect(weekStartOf(WED)).toBe('2026-12-06');
    expect(weekStartOf(NEXT_SUN - 1)).toBe('2026-12-06');
    expect(weekStartOf(NEXT_SUN)).toBe('2026-12-13');
  });

  it('新玩家未設置；第一次設置本週生效', () => {
    expect(read(WED)).toEqual({ count: 0, pending: null, isFirst: true });
    setWeeklyGoal('u1', 3, WED);
    expect(read(WED)).toEqual({ count: 3, pending: null, isFirst: false });
  });

  it('再次修改下週日起才生效；改回原本的次數就取消', () => {
    setWeeklyGoal('u1', 3, WED);
    setWeeklyGoal('u1', 5, WED);
    expect(read(NEXT_SUN - 1)).toMatchObject({ count: 3, pending: 5 });
    expect(read(NEXT_SUN)).toMatchObject({ count: 5, pending: null });
    setWeeklyGoal('u1', 3, WED);
    expect(read(NEXT_SUN)).toMatchObject({ count: 3, pending: null });
  });
});

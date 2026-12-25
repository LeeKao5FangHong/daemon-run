import { describe, expect, it } from 'vitest';

import { clampDelta, dragTargetIndex, shiftOf } from './sortable';

// 四列，相鄰兩列間距 50
describe('dragTargetIndex（FR-FRND-18 拖曳排序）', () => {
  it.each([
    ['沒移動', 1, 0, 1],
    ['往下不到一半', 0, 20, 0],
    ['往下過一半', 0, 30, 1],
    ['往下拖到最底（超出也只到最後）', 0, 400, 3],
    ['往上過一半', 2, -30, 1],
    ['往上拖到最頂', 3, -400, 0],
  ])('%s', (_, from, delta, expected) => {
    expect(dragTargetIndex(from, delta, 50, 4)).toBe(expected);
  });
});

describe('clampDelta', () => {
  it('不能拖出清單上下緣', () => {
    expect(clampDelta(-999, 1, 4, 50)).toBe(-50);
    expect(clampDelta(999, 1, 4, 50)).toBe(100);
    expect(clampDelta(10, 1, 4, 50)).toBe(10);
  });
});

describe('shiftOf', () => {
  it('往下拖：被越過的列往上讓一格', () => {
    expect([0, 1, 2, 3].map((index) => shiftOf(index, 0, 2))).toEqual([0, -1, -1, 0]);
  });
  it('往上拖：被越過的列往下讓一格', () => {
    expect([0, 1, 2, 3].map((index) => shiftOf(index, 3, 1))).toEqual([0, 1, 1, 0]);
  });
});

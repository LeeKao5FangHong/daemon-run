import { describe, expect, it } from 'vitest';

import { dragTargetIndex } from './sortable';

// 四列，每列高 50，從 0 排到 200
const rows = [0, 50, 100, 150].map((top) => ({ top, height: 50 }));

describe('dragTargetIndex（FR-FRND-18 拖曳排序）', () => {
  it.each([
    ['還在原本那一列', 1, 60, 1],
    ['往下拖過下一列的中線', 0, 80, 1],
    ['往下拖到最底', 0, 400, 3],
    ['往上拖到最頂', 3, -20, 0],
    ['往上拖過上一列的中線', 2, 70, 1],
    ['沒有移動', 2, 120, 2],
  ])('%s', (_, from, y, expected) => {
    expect(dragTargetIndex(rows, y, from)).toBe(expected);
  });
});

import { describe, expect, it } from 'vitest';

import { scatterMeadow } from './meadowScatter';

const RING = {
  width: 924,
  height: 700,
  centerX: 466,
  centerY: 958,
  minRadius: 160,
  maxRadius: 360,
  count: 66,
  gap: 54,
};

describe('草地上的小花與草叢', () => {
  it('放滿指定數量，任兩個都不重疊', () => {
    const points = scatterMeadow(RING).map((item) => ({
      x: (item.left / 100) * RING.width,
      y: (item.top / 100) * RING.height,
    }));

    expect(points).toHaveLength(RING.count);
    points.forEach((point, index) => {
      for (const other of points.slice(index + 1)) {
        expect(Math.hypot(point.x - other.x, point.y - other.y)).toBeGreaterThanOrEqual(RING.gap);
      }
    });
  });

  it('每次算出的位置相同', () => {
    expect(scatterMeadow(RING)).toEqual(scatterMeadow(RING));
  });
});

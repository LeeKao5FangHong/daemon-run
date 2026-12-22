import { describe, expect, it } from 'vitest';

import { createElevationAccumulator } from './elevation.ts';

function accumulate(alts: (number | null)[], stepM = 10) {
  const elevation = createElevationAccumulator(stepM);
  for (const alt of alts) elevation.add(alt);
  return { ascentM: elevation.ascentM, descentM: elevation.descentM };
}

const climb = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

describe('createElevationAccumulator', () => {
  it('AC-REC-29 高度在 100–108 m 抖動時爬升與下降為 0', () => {
    expect(accumulate([100, 108, 101, 107, 100, 108, 102, 100])).toEqual({
      ascentM: 0,
      descentM: 0,
    });
  });

  it('AC-REC-30 每點上升 1 m 從 100 到 160 m 時爬升 60', () => {
    expect(accumulate(climb(100, 160))).toEqual({ ascentM: 60, descentM: 0 });
  });

  it('從最低點起算：先降 5 m 再升 12 m 計入 12 m', () => {
    expect(accumulate([100, 95, 107])).toEqual({ ascentM: 12, descentM: 0 });
  });

  it('下降以最高點起算，另有自己的參考高度', () => {
    expect(accumulate([100, 104, 90, 95, 80])).toEqual({ ascentM: 0, descentM: 29 });
  });

  it('門檻 0 等於逐點正負高度差的加總', () => {
    expect(accumulate([10, 11, 14, 13, 12, 20, 19.5], 0)).toEqual({
      ascentM: 12,
      descentM: 2.5,
    });
  });

  it('reset 之後不計跨越的高度差', () => {
    const elevation = createElevationAccumulator(10);
    elevation.add(100);
    elevation.reset();
    elevation.add(150);
    elevation.add(155);
    expect(elevation.ascentM).toBe(0);
    elevation.add(160);
    expect(elevation.ascentM).toBe(10);
  });

  it('null 高度之後重新起算，不計跨越缺值的高度差', () => {
    expect(accumulate([100, 105, null, 120, 125])).toEqual({ ascentM: 0, descentM: 0 });
    expect(accumulate([100, null, 110, 120])).toEqual({ ascentM: 10, descentM: 0 });
  });

  it('門檻 0 遇到 null 高度時與舊的逐點加總相同（只算相鄰兩點都有高度的差）', () => {
    expect(accumulate([100, null, 110, 105], 0)).toEqual({ ascentM: 0, descentM: 5 });
  });
});

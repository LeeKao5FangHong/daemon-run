import { describe, expect, it } from 'vitest';

import { motionPose } from '@/components/motionPose';

import { accessoryPart } from './accessoryArt';

describe('accessoryPart', () => {
  it.each(['round-glasses', 'sunglasses', 'sport-glasses', 'heart-glasses'])(
    'AC-CHAR-09：臉部飾品 %s 在運動畫面改用單品圖的向量（不用圖片嵌入，才不會抖動）',
    (id) => {
      const motion = accessoryPart(id).art.stand?.motion;
      expect(motion).toContain('<path');
      expect(motion).not.toContain('<image');
      expect(motion).not.toContain('class=');
    },
  );

  it('AC-CHAR-09：帽子在運動畫面沿用穿戴圖', () => {
    expect(accessoryPart('cap').art.stand?.motion).toBeUndefined();
  });

  it('AC-CHAR-09：勳章本體只在騎車時移到左下方，健走、跑步、站姿不變', () => {
    const art = accessoryPart('medal').art.stand;
    expect(art?.ride).toContain('translate(-24 -8)');
    expect(art?.motion).toBeUndefined();
    for (const state of ['move', 'rest'] as const) {
      const pose = (type: 'walk' | 'run' | 'ride') =>
        motionPose(type, 0, state, undefined, { accessory: art });
      expect(pose('ride')).toContain('translate(-24 -8)');
      expect(pose('walk')).not.toContain('translate(-24 -8)');
      expect(pose('run')).not.toContain('translate(-24 -8)');
    }
  });
});

import { describe, expect, it } from 'vitest';

import { motionPose } from '@/components/motionPose';

import { accessoryPart } from './accessoryArt';

const wearFiles = import.meta.glob<string>('@/assets/accessories/{wear,motion}-*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
});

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
  it.each(['red-stripe-socks', 'christmas-socks'])(
    'AC-CHAR-09：襪子 %s 在運動畫面用襪子單品圖綁在腿上（側面沒有穿戴圖）',
    (id) => {
      const part = accessoryPart(id);
      expect(part.legSock).toContain('<path');
      expect(part.legSock).not.toContain('class=');
      // 原點在腳掌中心：單品圖整個往左上平移
      expect(part.legSock).toMatch(/translate\(-\d/);
      const pose = motionPose('walk', 0, 'move', undefined, { sock: part.legSock });
      expect(pose).toContain(part.legSock!);
    },
  );

  it.each(['red-stripe-socks', 'christmas-socks'])(
    '襪子 %s 騎車時用整隻襪子單品圖（含外框），健走跑步用不含外框的襪子圖',
    (id) => {
      const part = accessoryPart(id);
      expect(part.legSockRide).toContain('#0b4a89');
      expect(part.legSockRide).not.toContain('class=');
      expect(part.legSock).not.toEqual(part.legSockRide);
    },
  );

  it('其他配件沒有腿上的襪子圖', () => {
    expect(accessoryPart('cap').legSock).toBeUndefined();
  });

  it('穿戴圖只有配件本身：沒有夾帶吉祥物的身體（#D4F4B0）與眼睛，否則換顏色時會被蓋住', () => {
    expect(Object.keys(wearFiles).length).toBeGreaterThan(20);
    for (const [path, svg] of Object.entries(wearFiles)) {
      expect(svg.toLowerCase(), path).not.toContain('#d4f4b0');
      // 吉祥物眼睛白色外圈的線寬
      expect(svg, path).not.toContain('stroke-width="9.1px"');
    }
  });

  it.each(['fried-egg', 'rubber-duck', 'santa-hat', 'swirl-glasses', 'red-nose'])(
    '%s 的穿戴圖只有單品圖的內容（不拆前後層、沒有 class 樣式）',
    (id) => {
      const art = accessoryPart(id).art.stand;
      expect(art?.front).toContain('<');
      expect(art?.back).toBeUndefined();
      expect(art?.front).not.toContain('class=');
    },
  );
  it('馴鹿角：左邊那支在角色頭後面（後層），右邊那支在前面', () => {
    const art = accessoryPart('reindeer-antlers').art.stand;
    expect(art?.back).toContain('<path');
    expect(art?.front).toContain('<path');
    expect(art?.back).not.toBe(art?.front);
    expect(art?.back).not.toContain('class=');
    // 後層只有左邊的角（x 在 0–200），前層只有右邊的角（x 在 400 以上）
    expect(art?.back).not.toContain('cx="409.49"');
    expect(art?.front).toContain('cx="409.49"');
  });

  it.each(['sport-glasses', 'earmuffs'])(
    '%s 的頭像用專用的圖（新單品圖），站姿與運動畫面的穿戴圖不變',
    (id) => {
      const art = accessoryPart(id).art;
      expect(art.avatar?.front).toContain('<');
      expect(art.avatar?.front).not.toContain('class=');
      expect(art.avatar?.front).not.toBe(art.stand?.front);
    },
  );

  it('沒有頭像專用圖的配件，頭像借站姿的圖', () => {
    expect(accessoryPart('cap').art.avatar).toBeUndefined();
  });
});

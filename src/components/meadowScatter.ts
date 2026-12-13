// 草地上轉動的小花與草叢：在花叢圓心周圍的環帶裡隨機擺放，彼此不重疊。
// 用固定的偽亂數，每次畫面一樣（重繪時位置不會跳）

// grass-flowers.svg 裡的五朵花：中心座標與裁切框邊長（素材座標）
export const FLOWER_SPRITE_WIDTH = 776.55;
export const FLOWERS = [
  { x: 292.15, y: 60.76, box: 66 },
  { x: 497.4, y: 33.34, box: 66 },
  { x: 525.4, y: 110.08, box: 66 },
  { x: 742.45, y: 57.52, box: 58 },
  { x: 117.52, y: 81.66, box: 58 },
];

export type MeadowItem = {
  // 相對版面區塊的百分比
  left: number;
  top: number;
  // 在圓上的角度（度），草叢依此朝外長
  angle: number;
  // 第幾朵花；null 是草叢
  flower: number | null;
};

type Ring = {
  // 版面區塊的設計尺寸與圓心
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  minRadius: number;
  maxRadius: number;
  count: number;
  // 任兩個的最小距離
  gap: number;
};

function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 9301 + 49297) % 233280;
    return value / 233280;
  };
}

export function scatterMeadow(ring: Ring, seed = 11): MeadowItem[] {
  const next = seeded(seed);
  const placed: { x: number; y: number; item: MeadowItem }[] = [];

  for (let attempt = 0; attempt < 5000 && placed.length < ring.count; attempt += 1) {
    const angle = next() * 360;
    // 開根號讓環帶內的密度平均
    const radius = Math.sqrt(
      ring.minRadius ** 2 + next() * (ring.maxRadius ** 2 - ring.minRadius ** 2),
    );
    const radian = (angle * Math.PI) / 180;
    const x = ring.centerX + radius * Math.sin(radian);
    const y = ring.centerY - radius * Math.cos(radian);
    if (placed.some((other) => Math.hypot(other.x - x, other.y - y) < ring.gap)) continue;

    // 大約每三個放一叢草
    const flower = placed.length % 3 === 2 ? null : Math.floor(next() * FLOWERS.length);
    placed.push({
      x,
      y,
      item: { left: (x / ring.width) * 100, top: (y / ring.height) * 100, angle, flower },
    });
  }
  return placed.map((entry) => entry.item);
}

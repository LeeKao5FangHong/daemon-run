import type { MascotArt, MascotPart } from '@/components/mascotLook';

// 配件圖：src/assets/accessories/ 的 SVG（美術稿轉出）。avatar-<key>.svg 是頭像專用的圖（站姿座標），有的話頭像改用它，不借站姿的穿戴圖。穿戴圖已換算成站姿素材的座標。
// wear-<key>.svg 是正面站姿穿戴圖，wear-<key>-back.svg 是身體後面的部分，item-<key>.svg 是單品圖，
// motion-<key>.svg 是運動畫面用的圖（臉部飾品：單品圖的向量放到穿戴位置；用圖片嵌入會對齊像素而抖動）。
// 用 glob 載入，缺檔的配件在該姿勢就不顯示（FR-CHAR-10），不會出現破圖
const raw = import.meta.glob<string>(
  '@/assets/accessories/{wear,motion,avatar,sock,sockride}-*.svg',
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
);
const items = import.meta.glob<string>('@/assets/accessories/item-*.svg', {
  query: '?url',
  import: 'default',
  eager: true,
});

const byName = (files: Record<string, string>) =>
  new Map(
    Object.entries(files).map(([path, value]) => [
      path.split('/').pop()!.replace('.svg', ''),
      value,
    ]),
  );
const wearFiles = byName(raw);
const itemFiles = byName(items);

// 只留 <svg> 的內層
const inner = (svg: string) => svg.replace(/^\s*<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');

// 單品圖網址（商店與衣櫃的卡片）；沒有圖時是 undefined
export const accessoryThumbUrl = (id: string) => itemFiles.get(`item-${id}`);

// 騎車時勳章本體不掛在正下方：沿帶子移到角色左下方（站姿素材座標），帶子不動
const MEDAL_RIDE_SHIFT = 'translate(-24 -8)';

// 配件的圖層（站姿）；沒有圖時回傳沒有任何姿勢的配件
export function accessoryPart(id: string): MascotPart {
  const front = wearFiles.get(`wear-${id}`);
  if (front === undefined) return { id, art: {} };
  const back = wearFiles.get(`wear-${id}-back`);
  const motion = wearFiles.get(`motion-${id}`);
  const avatar = wearFiles.get(`avatar-${id}`);
  const art: MascotArt = {
    front: inner(front),
    ...(back ? { back: inner(back) } : {}),
    ...(motion ? { motion: inner(motion) } : {}),
  };
  if (id === 'medal') art.ride = `<g transform="${MEDAL_RIDE_SHIFT}">${art.front}</g>`;
  const legSock = wearFiles.get(`sock-${id}`);
  const legSockRide = wearFiles.get(`sockride-${id}`);
  return {
    id,
    art: { stand: art, ...(avatar ? { avatar: { front: inner(avatar) } } : {}) },
    ...(legSock ? { legSock: inner(legSock) } : {}),
    ...(legSockRide ? { legSockRide: inner(legSockRide) } : {}),
  };
}

import type { ActivityType } from '@/types/activity';

import {
  darkenColor,
  DEFAULT_MASCOT_COLOR,
  RAINBOW_COLOR,
  rainbowDefs,
  type MascotArt,
} from './mascotLook';

// 往左前進的角色分解動作（走路、跑步、騎車）。同一份幾何同時用在計時頁動畫與 Penpot 元件
const LINE = '#0B4A89';

type Point = { x: number; y: number };

const fix = (value: number) => Math.round(value * 10) / 10;

// 兩段腿的膝蓋位置：髖到腳踝固定長度，膝蓋一律往前（左）彎
function knee(hip: Point, ankle: Point, length: number): Point {
  const dx = ankle.x - hip.x;
  const dy = ankle.y - hip.y;
  const distance = Math.min(Math.hypot(dx, dy), length * 2 - 0.1);
  const bend = Math.sqrt(length ** 2 - (distance / 2) ** 2);
  const side = dy > 0 ? 1 : -1;
  return {
    x: hip.x + dx / 2 - (side * (bend * dy)) / distance,
    y: hip.y + dy / 2 + (side * (bend * dx)) / distance,
  };
}

// 襪子單品圖（原點在腳掌中心、襪管朝上）縮到襪管外寬等於腿的外寬（19），
// 單品圖襪管外寬 = 117.83 + 外框 14.58
const SOCK_SCALE = 19 / (117.83 + 14.58);

// 襪子頂端（單品圖座標，含外框）離腳掌中心的距離；單品圖自己有襪口那條頂線，頂端以上已切掉
const SOCK_TUBE_HEIGHT = 144;
// 底色只塗到襪口頂線的中心（頂線自己比它再高半條線寬）
const SOCK_BASE_HEIGHT = 136;
// 襪口與條紋所在的一段（離腳掌中心的距離，單品圖座標），襪子再短也要留著
const SOCK_BAND_TOP = 144;
const SOCK_BAND_BOTTOM = 80;
// 襪腳（不轉）從腳踝上方 SOCK_FOOT_TOP 開始；襪管（會轉）畫到腳踝上方 SOCK_FOOT_OVERLAP 為止，中間重疊一段免得轉動時露縫
const SOCK_FOOT_TOP = 40;
const SOCK_FOOT_OVERLAP = 20;

// 把襪子的單品圖綁在腿的最後一段（小腿）：腳掌中心放在腳踝，襪管朝向髖或膝蓋，
// 隨腿一起擺動。from 是最後一段的起點；襪子不超過 from（騎車時不超過膝蓋）。
// 襪子的顏色與花紋只畫在腿的內色範圍（legPath 描 14 寬）裡，所以腳掌的形狀、大小、擺動跟沒穿襪子時完全一樣。
// 遠側的腿比身體暗一點，襪子也跟著暗
function sockOnLeg(
  from: Point,
  ankle: Point,
  legPath: string,
  markup: string,
  isFar: boolean,
): string {
  const dx = from.x - ankle.x;
  const dy = from.y - ankle.y;
  // 襪管原本朝上 (0, -1)，轉到朝向 (dx, dy)
  const angle = (Math.atan2(dx, -dy) * 180) / Math.PI;
  const origin = `translate(${fix(ankle.x)} ${fix(ankle.y)})`;
  const scale = `scale(${fix(SOCK_SCALE * 1000) / 1000})`;
  const length = Math.min(Math.hypot(dx, dy) / SOCK_SCALE, SOCK_TUBE_HEIGHT);
  const id = `acc-legcut-${isFar ? 'far' : 'near'}`;
  const clip = (name: string, top: number, bottom: number) =>
    `<clipPath id="${id}-${name}"><rect x="-130" y="${fix(top)}" width="260" height="${fix(bottom - top)}"/></clipPath>`;
  const piece = (name: string, top: number, bottom: number, shift = 0) =>
    clip(name, top, bottom) +
    `<g transform="translate(0 ${fix(shift)})"><g clip-path="url(#${id}-${name})">${markup}</g></g>`;
  // 小腿比襪管長：直接切掉多的頂端。比襪管短（騎車）：襪口／條紋那一段（離腳掌 SOCK_BAND_TOP～SOCK_BAND_BOTTOM）
  // 不能被切掉，所以拿掉襪管中間一段，把這一段接到腳掌上方
  const band = SOCK_BAND_TOP - SOCK_BAND_BOTTOM;
  const squeezed = length < SOCK_BAND_TOP;
  // 襪管跟著小腿轉；腳掌跟沒穿襪子時一樣永遠朝左、不跟著轉，所以另外一塊不轉的襪腳蓋在腳踝（兩塊在腳踝上方重疊一小段）
  const tube = squeezed
    ? piece('tube', -(length - band), -SOCK_FOOT_OVERLAP) +
      piece('band', -SOCK_BAND_TOP, -SOCK_BAND_BOTTOM, SOCK_BAND_TOP - length)
    : piece('tube', -length, -SOCK_FOOT_OVERLAP);
  const foot = piece('foot', -SOCK_FOOT_TOP, 130);
  // 先畫襪腳、再畫襪管：上半部（襪管）的圖層在下半部（襪腳）之上
  const body =
    `<g transform="${origin} ${scale}">${foot}</g>` +
    `<g transform="${origin} rotate(${fix(angle)}) ${scale}">${tube}</g>`;
  // 先用襪子的底色把腿的內色範圍整段塗滿（腳掌形狀與沒穿襪子時一樣），單品圖的花紋再蓋上去
  const baseLength = Math.min(length, SOCK_BASE_HEIGHT);
  const reach = (baseLength * SOCK_SCALE) / (Math.hypot(dx, dy) || 1);
  const top = { x: ankle.x + dx * reach, y: ankle.y + dy * reach };
  const base = markup.match(/fill="(#[0-9a-fA-F]{3,6})"/)?.[1] ?? '#fff';
  const baseStroke = (d: string, cap: string) =>
    `<path d="${d}" fill="none" stroke="${base}" stroke-width="14" stroke-linecap="${cap}"/>`;
  const under =
    baseStroke(`M${fix(top.x)} ${fix(top.y)}L${fix(ankle.x)} ${fix(ankle.y)}`, 'butt') +
    baseStroke(`M${fix(ankle.x)} ${fix(ankle.y)}h-7`, 'round');
  const mask = `acc-legmask-${isFar ? 'far' : 'near'}`;
  return (
    `<mask id="${mask}" maskUnits="userSpaceOnUse" x="-100" y="-100" width="400" height="400">` +
    `<path d="${legPath}" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/></mask>` +
    `<g${isFar ? ' style="filter:brightness(0.93)"' : ''}><g mask="url(#${mask})">${under}${body}</g></g>`
  );
}

// 騎車時的襪子：整隻襪子單品圖（原點在腳掌中心、襪管朝上、含自己的腳與外框）綁在腿的最後一段，
// 襪管朝向膝蓋，隨腿一起轉動。小腿比襪管短時，拿掉襪管中間一段，把襪口與條紋那一段接到腳掌上方
const WHOLE_SOCK_TUBE_HEIGHT = 144;
const WHOLE_SOCK_BAND_BOTTOM = 80;
// 穿整隻襪子時腿的線條比腳踝提早結束的距離，讓腿的圓頭藏在襪子裡
const WHOLE_SOCK_LEG_INSET = 9;

function wholeSockOnLeg(from: Point, ankle: Point, markup: string, isFar: boolean): string {
  const dx = from.x - ankle.x;
  const dy = from.y - ankle.y;
  const angle = (Math.atan2(dx, -dy) * 180) / Math.PI;
  const place = `translate(${fix(ankle.x)} ${fix(ankle.y)}) rotate(${fix(angle)}) scale(${fix(SOCK_SCALE * 1000) / 1000})`;
  const length = Math.min(Math.hypot(dx, dy) / SOCK_SCALE, WHOLE_SOCK_TUBE_HEIGHT);
  const id = `acc-ridecut-${isFar ? 'far' : 'near'}`;
  const clip = (name: string, top: number, bottom: number) =>
    `<clipPath id="${id}-${name}"><rect x="-130" y="${fix(top)}" width="260" height="${fix(bottom - top)}"/></clipPath>`;
  const band = WHOLE_SOCK_TUBE_HEIGHT - WHOLE_SOCK_BAND_BOTTOM;
  const body =
    length < WHOLE_SOCK_TUBE_HEIGHT
      ? clip('low', -(length - band), 130) +
        `<g clip-path="url(#${id}-low)">${markup}</g>` +
        clip('band', -WHOLE_SOCK_TUBE_HEIGHT, -WHOLE_SOCK_BAND_BOTTOM) +
        `<g transform="translate(0 ${fix(WHOLE_SOCK_TUBE_HEIGHT - length)})"><g clip-path="url(#${id}-band)">${markup}</g></g>`
      : clip('low', -length, 130) + `<g clip-path="url(#${id}-low)">${markup}</g>`;
  return `<g transform="${place}"${isFar ? ' style="filter:brightness(0.93)"' : ''}>${body}</g>`;
}

// 一條腿：深藍外框加內色，末端往左伸出腳掌。給 length 時中間彎膝蓋（騎車），否則是直腿。
// 有襪子時，腿照舊畫，最後一段的內色再換上襪子的顏色與花紋
function leg(
  hip: Point,
  ankle: Point,
  fill: string,
  length?: number,
  sock?: { markup: string; isFar: boolean; whole?: boolean },
): string {
  const joint = length === undefined ? undefined : knee(hip, ankle, length);
  const bendTo = joint ? `L${fix(joint.x)} ${fix(joint.y)}` : '';
  // 整隻襪子（騎車）自己有腳掌：腿只畫到腳踝上方一點，免得腿的圓頭從襪子底下露出來
  const from = joint ?? hip;
  const gap = Math.hypot(from.x - ankle.x, from.y - ankle.y) || 1;
  const tip = sock?.whole
    ? {
        x: ankle.x + ((from.x - ankle.x) / gap) * WHOLE_SOCK_LEG_INSET,
        y: ankle.y + ((from.y - ankle.y) / gap) * WHOLE_SOCK_LEG_INSET,
      }
    : ankle;
  const d = `M${fix(hip.x)} ${fix(hip.y)}${bendTo}L${fix(tip.x)} ${fix(tip.y)}${sock?.whole ? '' : 'h-7'}`;
  const stroke = (color: string, width: number) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  return (
    stroke(LINE, 19) +
    stroke(fill, 14) +
    (sock
      ? sock.whole
        ? wholeSockOnLeg(from, ankle, sock.markup, sock.isFar)
        : sockOnLeg(from, ankle, d, sock.markup, sock.isFar)
      : '')
  );
}

// 首頁吉祥物（mascot-home.svg「首頁吉祥物」）的臉，擺正後靠左：瞳孔看左，嘴巴對齊兩眼中間
const FACE =
  '<g transform="translate(2.1 0)"><path d="M39.2624 44.5109C41.0725 44.4835 40.332 48.1136 37.9871 50.0041C36.1769 51.4698 33.5988 51.4424 31.7338 49.9493C30.2391 48.7575 29.4437 46.826 29.6768 44.9904C29.7454 44.5931 30.3214 44.5246 30.5682 44.5109C30.815 44.4972 31.4321 44.5931 31.391 45.0314C31.2264 47.2506 32.9269 49.5246 35.2993 49.2232C37.2877 48.9767 38.4396 47.0315 38.4122 45.1684C38.3985 44.6342 38.9196 44.5109 39.2624 44.5109Z" fill="#0B4A89"/></g><path d="M26.0018 40.9904C29.7658 40.9904 32.8172 37.9422 32.8172 34.1822C32.8172 30.4221 29.7658 27.3739 26.0018 27.3739C22.2377 27.3739 19.1863 30.4221 19.1863 34.1822C19.1863 37.9422 22.2377 40.9904 26.0018 40.9904Z" fill="white" stroke="#0B4A89" stroke-width="1.56"/><g transform="translate(0 1.77)"><path d="M23.8003 36.6844C26.1632 36.6844 28.0788 34.7709 28.0788 32.4104C28.0788 30.05 26.1632 28.1365 23.8003 28.1365C21.4373 28.1365 19.5217 30.05 19.5217 32.4104C19.5217 34.7709 21.4373 36.6844 23.8003 36.6844Z" fill="#0B4A89"/></g><path d="M46.7772 41.9082C50.5412 41.9082 53.5926 38.86 53.5926 35.1C53.5926 31.3399 50.5412 28.2917 46.7772 28.2917C43.0131 28.2917 39.9617 31.3399 39.9617 35.1C39.9617 38.86 43.0131 41.9082 46.7772 41.9082Z" fill="white" stroke="#0B4A89" stroke-width="1.3"/><g transform="translate(0 1.78)"><path d="M44.5556 37.5931C46.9186 37.5931 48.8342 35.6796 48.8342 33.3191C48.8342 30.9587 46.9186 29.0452 44.5556 29.0452C42.1927 29.0452 40.2771 30.9587 40.2771 33.3191C40.2771 35.6796 42.1927 37.5931 44.5556 37.5931Z" fill="#0B4A89"/></g>';

// 喘氣時張開的嘴，蓋掉微笑；open 為 0–1 的張口程度
function pantingFace(open: number): string {
  // 第一個群組是微笑的嘴，其餘是眼睛
  const eyes = FACE.slice(FACE.indexOf('</g>') + 4);
  return `${eyes}<ellipse cx="36.4" cy="48" rx="4.6" ry="${fix(2.6 + 2.8 * open)}" fill="${LINE}"/>`;
}

// 身上的配件：直接用正面站姿的穿戴圖，不另外畫側面角度
export type MotionArt = {
  face?: MascotArt;
  hat?: MascotArt;
  accessory?: MascotArt;
  // 特殊類（紅鼻子）跟著臉走
  special?: MascotArt;
  // 襪子單品圖（單隻，原點在腳掌中心）綁在腿上，不是疊在身體上
  sock?: string;
  // 騎車用的整隻襪子單品圖（含自己的腳與外框），整隻綁在腿上跟著轉
  sockRide?: string;
};

// 站姿素材的身體圓心與這裡身體圓（r=39）相對站姿身體（r≈44）的比例
const STAND_BODY = { x: 50.47, y: 50.42 };
const BODY_SCALE = 0.886;

function body(
  x: number,
  y: number,
  color: string,
  face: string = FACE,
  art: MotionArt = {},
): string {
  // 眼鏡跟著臉走（側面的臉比正面低），帽子與配件跟著身體圓
  const onFace = `translate(${x - 13} ${fix(y - 7)}) scale(0.89) translate(-36.39 -34.64)`;
  const onBody = `translate(${x} ${fix(y)}) scale(${BODY_SCALE}) translate(${-STAND_BODY.x} ${-STAND_BODY.y})`;
  const layer = (markup: string | undefined, transform: string) =>
    markup ? `<g transform="${transform}">${markup}</g>` : '';
  const parts = [
    [art.face, onFace],
    [art.hat, onBody],
    [art.accessory, onBody],
    [art.special, onFace],
  ] as const;

  return (
    `<g>` +
    parts.map(([part, transform]) => layer(part?.back, transform)).join('') +
    `<circle cx="${x}" cy="${fix(y)}" r="39" fill="${color}" stroke="${LINE}" stroke-width="2.5"/>` +
    `<g transform="translate(${x - 13} ${fix(y - 7)}) rotate(-2.5) scale(0.89) translate(-36.39 -34.64)">${face}</g>` +
    parts.map(([part, transform]) => layer(part?.motion ?? part?.front, transform)).join('') +
    `</g>`
  );
}

const sockOf = (art: MotionArt, isFar: boolean) =>
  art.sock ? { markup: art.sock, isFar } : undefined;
// 騎車：整隻襪子圖綁在腿上
const rideSockOf = (art: MotionArt, isFar: boolean) =>
  art.sockRide ? { markup: art.sockRide, isFar, whole: true } : undefined;

function wheel(x: number, angle: number): string {
  const spokes = [0, 60, 120]
    .map((offset) => {
      const rad = ((angle + offset) * Math.PI) / 180;
      const dx = fix(17 * Math.cos(rad));
      const dy = fix(17 * Math.sin(rad));
      return `<path d="M${fix(x - dx)} ${fix(102 - dy)}L${fix(x + dx)} ${fix(102 + dy)}" stroke="${LINE}" stroke-width="1.5"/>`;
    })
    .join('');
  return `<circle cx="${x}" cy="102" r="19" fill="#FFFFFF" fill-opacity="0.35" stroke="${LINE}" stroke-width="4"/>${spokes}`;
}

const GAIT = {
  walk: { stride: 6, lift: 5, bob: 2 },
  run: { stride: 11, lift: 9, bob: 4 },
};

export const MOTION_VIEW_BOX: Record<ActivityType, string> = {
  walk: '0 0 108 124',
  run: '0 0 108 124',
  ride: '0 -4 120 128',
};

// 呼出的氣往左飄。x、y 是身體圓心
function puffs(phase: number, x: number, y: number, color = '#FFFFFF'): string {
  const puff = (offset: number) => {
    const t = (phase + offset) % 1;
    return `<circle cx="${fix(x - 36 - 16 * t)}" cy="${fix(y + 14 - 6 * t)}" r="${fix(2 + 3 * t)}" fill="${color}" fill-opacity="${fix(1 - t)}"/>`;
  };
  return puff(0) + puff(0.5);
}

// 暫停時喘氣：呼氣加右上一滴汗
function breath(phase: number, x: number, y: number): string {
  const sweat = `<path d="M${x + 36} ${fix(y - 30)}q8 11 0 14q-8 -3 0 -14z" fill="#9AD7F5" stroke="${LINE}" stroke-width="1.5"/>`;
  return puffs(phase, x, y) + sweat;
}

function bikeFrame(): string {
  return `<path d="M24 102L36 72L60 100L82 72L98 102M36 72H82M60 100H98M36 72L32 62H22" fill="none" stroke="${LINE}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function crank(pedal: Point): string {
  return `<path d="M60 100L${fix(pedal.x)} ${fix(pedal.y)}" stroke="${LINE}" stroke-width="3" stroke-linecap="round"/>`;
}

// 停住的姿勢：健走、跑步站著，自行車單腳著地坐在車上。
// rest 是開始前的平靜休息，pant 是運動途中暫停時喘氣
function stillPose(
  type: ActivityType,
  phase: number,
  isPanting: boolean,
  color: string,
  art: MotionArt,
): string {
  const far = darkenColor(color);
  const breathe = Math.sin(phase * Math.PI * 2);
  const face = isPanting ? pantingFace((1 - breathe) / 2) : FACE;
  const heave = isPanting ? (type === 'walk' ? 2.5 : 3.5) : 1;
  const y = (type === 'ride' ? 47 : 54) + heave * breathe;

  if (type === 'ride') {
    const hip = { x: 68, y: 82 };
    const pedal = { x: 67, y: 100 };
    return (
      wheel(24, 0) +
      wheel(98, 0) +
      crank(pedal) +
      leg(hip, pedal, far, 15, rideSockOf(art, true)) +
      bikeFrame() +
      body(68, y, color, face, art) +
      leg(hip, { x: 56, y: 113 }, color, undefined, rideSockOf(art, false)) +
      (isPanting ? breath(phase, 68, y) : '')
    );
  }

  return (
    leg({ x: 50, y: 88 }, { x: 47, y: 113 }, far, undefined, sockOf(art, true)) +
    leg({ x: 64, y: 88 }, { x: 67, y: 113 }, color, undefined, sockOf(art, false)) +
    body(56, y, color, face, art) +
    (isPanting ? breath(phase, 56, y) : '')
  );
}

// tired 是邊跑邊喘（載入畫面用）
export type MotionState = 'move' | 'rest' | 'pant' | 'tired';

// 一個週期走兩步；phase 為 0–1。回傳 svg 內層標記，內容只由本檔的常數與數字組成
export function motionPose(
  type: ActivityType,
  phase: number,
  state: MotionState = 'move',
  color: string = DEFAULT_MASCOT_COLOR,
  art: MotionArt = {},
): string {
  const layers = motionLayers(type, phase, state, color, art);
  // 腿是線條，漸層用畫布座標，左右跨過身體圓的範圍
  return color === RAINBOW_COLOR
    ? rainbowDefs(' gradientUnits="userSpaceOnUse" x1="17" x2="107"') + layers
    : layers;
}

function motionLayers(
  type: ActivityType,
  phase: number,
  state: MotionState = 'move',
  color: string = DEFAULT_MASCOT_COLOR,
  art: MotionArt = {},
): string {
  // 騎車有專用圖的配件換成那張
  const rideFront = type === 'ride' ? art.accessory?.ride : undefined;
  if (rideFront) art = { ...art, accessory: { ...art.accessory!, motion: rideFront } };
  if (state === 'rest' || state === 'pant')
    return stillPose(type, phase, state === 'pant', color, art);
  const far = darkenColor(color);
  const turn = phase * Math.PI * 2;

  if (type === 'ride') {
    const hip = { x: 68, y: 82 };
    // 往左前進：輪子與踏板逆時針轉
    const pedal = (offset: number) => ({
      x: 60 + 7 * Math.cos(-turn + offset),
      y: 100 + 7 * Math.sin(-turn + offset),
    });
    return (
      wheel(24, -phase * 360) +
      wheel(98, -phase * 360) +
      crank(pedal(Math.PI)) +
      leg(hip, pedal(Math.PI), far, 15, rideSockOf(art, true)) +
      bikeFrame() +
      crank(pedal(0)) +
      body(68, 47 + Math.sin(turn * 2), color, FACE, art) +
      leg(hip, pedal(0), color, 15, rideSockOf(art, false))
    );
  }

  const { stride, lift, bob } = GAIT[type];
  const rise = -bob * Math.abs(Math.sin(turn));
  const hip = { x: 56, y: 90 + rise };
  // 抬起的那隻腳往左（前方）帶，著地的腳往右（後方）蹬
  const foot = (offset: number) => ({
    x: hip.x + (offset ? -6 : 6) + stride * Math.cos(turn + offset),
    y: 113 - lift * Math.max(0, Math.sin(turn + offset)),
  });
  return (
    leg({ x: hip.x - 6, y: hip.y }, foot(Math.PI), far, undefined, sockOf(art, true)) +
    leg({ x: hip.x + 6, y: hip.y }, foot(0), color, undefined, sockOf(art, false)) +
    (state === 'tired'
      ? body(56, 54 + rise, color, pantingFace((1 - Math.sin(turn)) / 2), art) +
        // 淺藍色的氣，米色底上才看得到
        puffs(phase, 56, 54 + rise, '#9AD7F5')
      : body(56, 54 + rise, color, FACE, art))
  );
}

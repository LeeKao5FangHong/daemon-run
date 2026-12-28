import { createContext, use } from 'react';

// 吉祥物的姿勢：正面站姿、頭像、哭臉、跌倒。側面行進（走、跑、騎）由 MascotMotion 以程式畫
export type MascotPose = 'stand' | 'avatar' | 'cry' | 'fall';

// 預設色：目前的吉祥物顏色（FR-CHAR-04）
export const DEFAULT_MASCOT_COLOR = '#D4F4B0';

// 彩虹色（Penpot「K 角色系統」）：不是單一色碼，SVG 填漸層。id 用 acc- 開頭，scopeIds 會讓每隻各自唯一
export const RAINBOW_COLOR = 'url(#acc-rainbow)';

const RAINBOW_STOPS = ['#FFF8B6', '#FFDEDE', '#E1FEFF', '#D4F4B0', '#C0D2FC'];

// attributes 給 linearGradient 的座標設定；預設是每個圖形自己左到右
export const rainbowDefs = (attributes = '') =>
  `<defs><linearGradient id="acc-rainbow"${attributes}>${RAINBOW_STOPS.map(
    (color, index) =>
      `<stop offset="${index / (RAINBOW_STOPS.length - 1)}" stop-color="${color}"/>`,
  ).join('')}</linearGradient></defs>`;

/** 色票等 HTML 元素用的 CSS background */
export const cssColor = (color: string) =>
  color === RAINBOW_COLOR ? `linear-gradient(90deg, ${RAINBOW_STOPS.join(', ')})` : color;

// 一件配件在某個姿勢的穿戴圖。座標系同該姿勢的吉祥物素材（站姿 100.945 × 129.706），
// front 畫在身體前面，back 畫在身體後面（例如耳罩的頭帶、勳章的緞帶）
// motion 是運動畫面用來取代 front 的圖（臉部飾品用單品圖）
export type MascotArt = {
  front: string;
  back?: string;
  motion?: string;
  // 只在騎車時取代 front（勳章本體移到左下方）
  ride?: string;
};

export type MascotPart = {
  id: string;
  // 側面行進姿勢（走、跑、騎）用的單隻襪子：直接取自襪子的單品圖，原點在腳掌中心，
  // MascotMotion 把它綁在每條腿上跟著動；沒給就不畫（FR-CHAR-10）
  legSock?: string;
  // 騎車時的襪子：整隻襪子單品圖（含自己的腳與外框），綁在腿上跟著轉
  legSockRide?: string;
  // 鍵是姿勢；沒有的姿勢不顯示這件配件，也不借用別的姿勢的圖（FR-CHAR-10）
  art: Partial<Record<MascotPose, MascotArt>>;
};

// 已解析的造型：顏色加四類各自穿的配件（沒有就是不佩戴）
export type MascotLook = {
  colorHex: string;
  face?: MascotPart;
  hat?: MascotPart;
  accessory?: MascotPart;
  sock?: MascotPart;
  special?: MascotPart;
};

export const DEFAULT_MASCOT_LOOK: MascotLook = { colorHex: DEFAULT_MASCOT_COLOR };

// 沒有 Provider 的地方（登入前的頁面）一律是預設外觀
export const MascotLookContext = createContext<MascotLook>(DEFAULT_MASCOT_LOOK);

export const useMascotLook = () => use(MascotLookContext);

const clamp = (value: number) => Math.min(255, Math.max(0, Math.round(value)));

// 把顏色調暗，用在側面姿勢遠側的腿（原本 #D4F4B0 對 #BFE39A 的關係）
export function darkenColor(hex: string, ratio = 0.055): string {
  // 漸層不調暗
  if (!hex.startsWith('#')) return hex;
  const value = Number.parseInt(hex.slice(1), 16);
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) =>
    clamp(channel * (1 - ratio * 1.8)),
  );
  return `#${channels
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

// 同一頁可能同時有很多隻吉祥物：配件裡的漸層、裁切 id（acc- 開頭）要每隻各自唯一，
// 否則會指到別隻身上（那隻被隱藏時就畫不出來）
export const scopeIds = (markup: string, scope: string) =>
  markup.replace(/(id="|url\(#|href="#)(acc-[\w-]+)/g, `$1$2${scope}`);

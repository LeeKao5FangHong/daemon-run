import { createContext, use } from 'react';

// 吉祥物的姿勢：正面站姿、頭像、哭臉、跌倒。側面行進（走、跑、騎）由 MascotMotion 以程式畫
export type MascotPose = 'stand' | 'avatar' | 'cry' | 'fall';

// 預設色：目前的吉祥物顏色（FR-CHAR-04）
export const DEFAULT_MASCOT_COLOR = '#D4F4B0';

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
  // 鍵是姿勢；沒有的姿勢不顯示這件配件，也不借用別的姿勢的圖（FR-CHAR-10）
  art: Partial<Record<MascotPose, MascotArt>>;
};

// 已解析的造型：顏色加三類各自穿的配件（沒有就是不佩戴）
export type MascotLook = {
  colorHex: string;
  face?: MascotPart;
  hat?: MascotPart;
  accessory?: MascotPart;
};

export const DEFAULT_MASCOT_LOOK: MascotLook = { colorHex: DEFAULT_MASCOT_COLOR };

// 沒有 Provider 的地方（登入前的頁面）一律是預設外觀
export const MascotLookContext = createContext<MascotLook>(DEFAULT_MASCOT_LOOK);

export const useMascotLook = () => use(MascotLookContext);

const clamp = (value: number) => Math.min(255, Math.max(0, Math.round(value)));

// 把顏色調暗，用在側面姿勢遠側的腿（原本 #D4F4B0 對 #BFE39A 的關係）
export function darkenColor(hex: string, ratio = 0.055): string {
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

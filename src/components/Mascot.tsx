import { useId } from 'react';

import avatar from '@/assets/mascot/mascot-avatar.svg?raw';
import cry from '@/assets/mascot/mascot-cry.svg?raw';
import fall from '@/assets/mascot/mascot-fall.svg?raw';
import stand from '@/assets/mascot/mascot-home.svg?raw';

import {
  RAINBOW_COLOR,
  rainbowDefs,
  scopeIds,
  useMascotLook,
  type MascotLook,
  type MascotPose,
} from './mascotLook';

// 開心的臉：笑彎的眼睛、張嘴笑、腮紅。蓋掉原本的眼睛和嘴巴（index.css 的 .mascot-happy），素材檔不改
const HAPPY_FACE =
  '<g id="開心表情" fill="none" stroke="#0A3F77" stroke-width="2.8" stroke-linecap="round">' +
  '<circle cx="16" cy="45" r="7" fill="#FF9DB0" stroke="none"/>' +
  '<circle cx="57" cy="46.5" r="7" fill="#FF9DB0" stroke="none"/>' +
  '<path d="M20.5 35.5q5.5-8 11 0.5M41.5 36.5q5.5-8 11 0.5"/>' +
  // D 字形的嘴：上緣是平的
  '<path d="M28.5 44h16a8 8.5 0 0 1-16 0z" fill="#0A3F77" stroke-linejoin="round"/>' +
  '</g>';

const BASE_COLOR = /#D4F4B0/gi;

const RAW: Record<MascotPose, string> = { stand, avatar, cry, fall };

// 各姿勢的 SVG 在容器裡的尺寸
const SIZE_CLASS: Record<MascotPose, string> = {
  stand: '[&>svg]:h-full [&>svg]:w-auto',
  cry: '[&>svg]:h-full [&>svg]:w-auto',
  avatar: '[&>svg]:size-full',
  fall: '[&>svg]:h-auto [&>svg]:w-full',
};

// 大頭貼沒有自己的配件圖，借用站姿的圖換算座標（暫定，和 FR-CHAR-10 不一致）。
// 帽子、配件對齊頭的圓（站姿身體圓心 → 頭像圓心）；面飾對齊兩隻眼睛
const AVATAR_HEAD = 'translate(163.5 158.5) scale(2.91) translate(-50.47 -50.42)';
const AVATAR_EYES = 'translate(163.5 121.5) rotate(-2.5) scale(3.17) translate(-36.39 -34.64)';
// 頭像專用圖（運動眼鏡）不旋轉：只對齊位置與大小
const AVATAR_EYES_LEVEL = 'translate(163.5 121.5) scale(3.17) translate(-36.39 -34.64)';

// 正臉置中後會蓋到眼睛的花，再往右上移（站姿素材座標）
const AVATAR_NUDGE: Record<string, string> = {
  flower: ' translate(7 -9)',
  'flower-five': ' translate(7 -9)',
};

function avatarMarkup(raw: string, look: MascotLook) {
  const layers = [
    { part: look.face, transform: AVATAR_EYES },
    { part: look.hat, transform: AVATAR_HEAD },
    { part: look.accessory, transform: AVATAR_HEAD },
    // 特殊類目前只有紅鼻子，位置是臉：和面飾一樣對齊眼睛
    { part: look.special, transform: AVATAR_EYES },
  ];
  const draw = (side: 'front' | 'back') =>
    layers
      .map(({ part, transform }) => {
        // 有頭像專用的圖就用它，否則借站姿的圖
        const art = (part?.art.avatar ?? part?.art.stand)?.[side];
        // 頭像專用的面飾不跟著眼睛轉
        const place = part?.art.avatar && transform === AVATAR_EYES ? AVATAR_EYES_LEVEL : transform;
        return art ? `<g transform="${place}${AVATAR_NUDGE[part?.id ?? ''] ?? ''}">${art}</g>` : '';
      })
      .join('');

  // 帽子會超出頭像的畫布，不能裁掉
  return raw
    .replace(/(<svg[^>]*?)>/, (_, open) => `${open} overflow="visible">${draw('back')}`)
    .replace(/<\/svg>\s*$/, `${draw('front')}</svg>`);
}

// 組出吉祥物的分層標記（腳、襪子、身體、臉、面飾、帽子、配件）。
// 站姿裡身體以外的圖層放在同一個 .mascot-bob，上下起伏時配件一起動、不會脫離角色（FR-CHAR-11）；腳不動。
// 大頭貼見 avatarMarkup；哭臉、跌倒沒有配件圖：只套顏色，不顯示配件（FR-CHAR-10）
export function mascotMarkup(pose: MascotPose, look: MascotLook, isHappy = false): string {
  const markup = layeredMarkup(pose, look, isHappy);
  return look.colorHex === RAINBOW_COLOR
    ? markup.replace(/<svg[^>]*>/, (open) => `${open}${rainbowDefs()}`)
    : markup;
}

function layeredMarkup(pose: MascotPose, look: MascotLook, isHappy: boolean): string {
  const raw = RAW[pose].replace(BASE_COLOR, look.colorHex);
  if (pose === 'avatar') return avatarMarkup(raw, look);
  if (pose !== 'stand') return raw;

  const arts = [look.face, look.hat, look.accessory, look.special]
    .map((part) => part?.art[pose])
    .filter((art) => art !== undefined);
  const back = arts.map((art) => art.back ?? '').join('');
  const front = arts.map((art) => art.front).join('');
  // 襪子穿在腳上：腳不跟著起伏，所以放在腳之後、起伏的群組之前（身體會蓋住襪子上緣）
  const sock = look.sock?.art[pose]?.front ?? '';

  return raw
    .replace('<g id="身體">', `${sock}<g class="mascot-bob">${back}<g id="身體">`)
    .replace(/<\/g><\/svg>\s*$/, `${isHappy ? HAPPY_FACE : ''}${front}</g></g></svg>`);
}

type MascotProps = {
  pose?: MascotPose;
  // 沒給就用目前登入者的造型（MascotLookContext）；衣櫃預覽、商店卡片用它換成別的造型
  look?: MascotLook;
  // 開心的臉（結算畫面）
  isHappy?: boolean;
  // 站姿的上下起伏與眨眼；卡片裡的小圖不需要
  isAnimated?: boolean;
  className?: string;
};

// 取代各畫面直接使用的吉祥物圖片。登入前沒有 Provider，一律是預設外觀（FR-CHAR-10）
export function Mascot({
  pose = 'stand',
  look,
  isHappy = false,
  isAnimated = true,
  className = '',
}: MascotProps) {
  const contextLook = useMascotLook();
  const current = look ?? contextLook;
  const scope = useId().replace(/[^\w-]/g, '');
  const classes = [
    SIZE_CLASS[pose],
    pose === 'stand' && isAnimated ? 'home-mascot' : '',
    isHappy ? 'mascot-happy' : '',
    className,
  ];

  return (
    <div
      aria-hidden="true"
      data-testid="mascot"
      data-pose={pose}
      data-color={current.colorHex}
      data-face={current.face?.id ?? ''}
      data-hat={current.hat?.id ?? ''}
      data-accessory={current.accessory?.id ?? ''}
      data-sock={current.sock?.id ?? ''}
      data-special={current.special?.id ?? ''}
      className={classes.filter(Boolean).join(' ')}
      // 內容是專案裡的素材檔與造型的配件圖，沒有使用者輸入
      dangerouslySetInnerHTML={{ __html: scopeIds(mascotMarkup(pose, current, isHappy), scope) }}
    />
  );
}

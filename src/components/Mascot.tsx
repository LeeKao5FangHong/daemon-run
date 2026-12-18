import { useId } from 'react';

import avatar from '@/assets/mascot/mascot-avatar.svg?raw';
import cry from '@/assets/mascot/mascot-cry.svg?raw';
import fall from '@/assets/mascot/mascot-fall.svg?raw';
import stand from '@/assets/mascot/mascot-home.svg?raw';

import { scopeIds, useMascotLook, type MascotLook, type MascotPose } from './mascotLook';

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

// 組出吉祥物的分層標記（腳、身體、臉、面飾、帽子、配件）。
// 站姿裡身體以外的圖層放在同一個 .mascot-bob，上下起伏時配件一起動、不會脫離角色（FR-CHAR-11）；腳不動。
// 其他姿勢目前沒有配件圖：只套顏色，不顯示配件，也不借用站姿的圖（FR-CHAR-10）
export function mascotMarkup(pose: MascotPose, look: MascotLook, isHappy = false): string {
  const raw = RAW[pose].replace(BASE_COLOR, look.colorHex);
  if (pose !== 'stand') return raw;

  const arts = [look.face, look.hat, look.accessory]
    .map((part) => part?.art[pose])
    .filter((art) => art !== undefined);
  const back = arts.map((art) => art.back ?? '').join('');
  const front = arts.map((art) => art.front).join('');

  return raw
    .replace('<g id="身體">', `<g class="mascot-bob">${back}<g id="身體">`)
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
      className={classes.filter(Boolean).join(' ')}
      // 內容是專案裡的素材檔與造型的配件圖，沒有使用者輸入
      dangerouslySetInnerHTML={{ __html: scopeIds(mascotMarkup(pose, current, isHappy), scope) }}
    />
  );
}

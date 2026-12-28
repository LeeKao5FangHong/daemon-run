import type { MascotLook } from '@/components/mascotLook';
import { DEFAULT_MASCOT_LOOK } from '@/components/mascotLook';

import { accessoryPart } from './accessoryArt';
import type { AccessoryEntry, ColorEntry, SaveLookInput } from './types';

// 把造型（顏色與配件的 id）換成 Mascot 要畫的圖層。找不到的顏色用預設色，找不到的配件視為不佩戴
export function toMascotLook(
  look: SaveLookInput,
  colors: readonly ColorEntry[],
  accessories: readonly AccessoryEntry[],
): MascotLook {
  const exists = (id: string | null) => id !== null && accessories.some((item) => item.id === id);
  const part = (id: string | null) => (id !== null && exists(id) ? accessoryPart(id) : undefined);

  return {
    colorHex:
      colors.find((color) => color.id === look.colorId)?.hex ?? DEFAULT_MASCOT_LOOK.colorHex,
    face: part(look.faceId),
    hat: part(look.hatId),
    accessory: part(look.accessoryId),
    sock: part(look.sockId),
    special: part(look.specialId),
  };
}

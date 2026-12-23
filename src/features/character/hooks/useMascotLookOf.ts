import { useMemo } from 'react';

import { DEFAULT_MASCOT_LOOK, type MascotLook } from '@/components/mascotLook';

import { toMascotLook } from '../mascotLook';
import type { SaveLookInput } from '../types';
import { useColors, useShopItems } from './useShopItems';

// 別人的造型（顏色與配件的 id）換成可以畫的圖層，例如好友的吉祥物頭像；還沒載到或沒給就是預設外觀
export function useMascotLookOf(look: SaveLookInput | undefined): MascotLook {
  const colors = useColors().data;
  const accessories = useShopItems().data;
  return useMemo(
    () =>
      look && colors && accessories ? toMascotLook(look, colors, accessories) : DEFAULT_MASCOT_LOOK,
    [look, colors, accessories],
  );
}

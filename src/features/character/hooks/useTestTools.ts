import { useQueryClient } from '@tanstack/react-query';

import { RAINBOW_COLOR, rainbowDefs } from '@/components/mascotLook';

import { accessoryThumbUrl } from '../accessoryArt';
import { characterApi, shopApi } from '../api';
import { markOutfitNew, resetNewOutfits } from '../newOutfitStore';

// 顏色沒有單品圖：畫一個填色的圓當獲得動畫裡的圖
const swatchUrl = (hex: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${hex === RAINBOW_COLOR ? rainbowDefs() : ''}<circle cx="50" cy="50" r="40" fill="${hex}" stroke="#0a3f77" stroke-width="5"/></svg>`,
  )}`;

// 開發用（首頁「測試」鈕）：向後端要一件還沒擁有的服裝或顏色。
// 回傳拿到的物品（id、名稱、圖網址）；都已擁有時是 null
export function useGrantTestOutfit() {
  const queryClient = useQueryClient();
  return async () => {
    const granted = await shopApi.grantTestOutfit();
    if (granted) markOutfitNew(granted.id);
    await queryClient.invalidateQueries({ queryKey: ['character'] });
    if (!granted) return null;
    let iconUrl = accessoryThumbUrl(granted.id) ?? '';
    if (granted.kind === 'color') {
      const colors = await characterApi.getColors();
      iconUrl = swatchUrl(colors.find((color) => color.id === granted.id)?.hex ?? '#D4F4B0');
    }
    return { id: granted.id, name: granted.name, iconUrl };
  };
}

// 開發用（首頁「測試」鈕）：清除所有已擁有的服裝與顏色，造型回到預設
export function useClearTestOwned() {
  const queryClient = useQueryClient();
  return async () => {
    await shopApi.clearTestOutfits();
    resetNewOutfits();
    await queryClient.invalidateQueries({ queryKey: ['character'] });
  };
}

// 開發用（首頁「測試」鈕）：清掉今天的獎勵領取紀錄，首頁的「已領取」回到未領取
export function useResetDailyReward() {
  const queryClient = useQueryClient();
  return async () => {
    await shopApi.resetTodayCoinGrants();
    await queryClient.invalidateQueries({ queryKey: ['character'] });
  };
}

// 開發用（首頁「測試」鈕）：直接加 100 荷包蛋
export function useGrantTestCoins() {
  const queryClient = useQueryClient();
  return async () => {
    await shopApi.grantTestCoins();
    await queryClient.invalidateQueries({ queryKey: ['character'] });
  };
}

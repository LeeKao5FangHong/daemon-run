import { useQueryClient } from '@tanstack/react-query';

import { RAINBOW_COLOR, rainbowDefs } from '@/components/mascotLook';

import { toParts } from '@/lib/taipeiTime';

import { clearSampleDailyReward, clearSampleOwned, grantSampleOutfit } from '../api.sample';
import { accessoryThumbUrl } from '../accessoryArt';
import { markOutfitNew, resetNewOutfits } from '../newOutfitStore';
import { characterKeys } from '../queryKeys';

// 顏色沒有單品圖：畫一個填色的圓當獲得動畫裡的圖
const swatchUrl = (hex: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${hex === RAINBOW_COLOR ? rainbowDefs() : ''}<circle cx="50" cy="50" r="40" fill="${hex}" stroke="#0a3f77" stroke-width="5"/></svg>`,
  )}`;

// 開發用（首頁「測試」鈕）：隨機送一件還沒擁有的服裝或顏色。後端（#142）完成後連同範例資料一起移除。
// 回傳拿到的物品（id、名稱、圖網址）；都已擁有時是 null
export function useGrantTestOutfit() {
  const queryClient = useQueryClient();
  return async () => {
    const granted = grantSampleOutfit();
    if (granted) markOutfitNew(granted.id);
    await queryClient.invalidateQueries({
      queryKey: granted?.kind === 'color' ? characterKeys.colors : characterKeys.accessories,
    });
    if (!granted) return null;
    const iconUrl =
      granted.kind === 'color' ? swatchUrl(granted.hex) : (accessoryThumbUrl(granted.id) ?? '');
    return { id: granted.id, name: granted.name, iconUrl };
  };
}

// 開發用（首頁「測試」鈕）：清掉今天的每日獎勵領取紀錄，讓達標後回首頁可以再跳一次獎勵視窗
export function useResetDailyReward() {
  return () => {
    const { year, month, day } = toParts(Date.now());
    clearSampleDailyReward(
      `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    );
  };
}

// 開發用（首頁「測試」鈕）：清除所有已擁有的服裝與顏色，造型回到預設
export function useClearTestOwned() {
  const queryClient = useQueryClient();
  return async () => {
    clearSampleOwned();
    resetNewOutfits();
    await queryClient.invalidateQueries({ queryKey: ['character'] });
  };
}

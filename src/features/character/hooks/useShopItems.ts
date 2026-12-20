import { useQuery } from '@tanstack/react-query';

import { characterApi } from '../api';
import { characterKeys } from '../queryKeys';

// 配件清單、本人的擁有狀態與解鎖進度（商店與衣櫃共用）
export function useShopItems(options: { isEnabled?: boolean } = {}) {
  return useQuery({
    queryKey: characterKeys.accessories,
    queryFn: () => characterApi.getAccessories(),
    enabled: options.isEnabled ?? true,
    staleTime: 30_000,
  });
}

// 顏色清單與擁有狀態
export function useColors(options: { isEnabled?: boolean } = {}) {
  return useQuery({
    queryKey: characterKeys.colors,
    queryFn: () => characterApi.getColors(),
    enabled: options.isEnabled ?? true,
    staleTime: 30_000,
  });
}

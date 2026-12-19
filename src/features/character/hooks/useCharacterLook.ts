import { useQuery } from '@tanstack/react-query';

import { characterApi } from '../api';
import { characterKeys } from '../queryKeys';

// 讀取目前造型，提供給所有吉祥物畫面（FR-CHAR-09）。儲存見 useSaveCharacterLook
export function useCharacterLook(options: { isEnabled?: boolean } = {}) {
  return useQuery({
    queryKey: characterKeys.look,
    queryFn: () => characterApi.getLook(),
    enabled: options.isEnabled ?? true,
    // 造型很少變，且儲存時直接更新快取
    staleTime: Infinity,
  });
}

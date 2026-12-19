import { useMutation, useQueryClient } from '@tanstack/react-query';

import { characterApi } from '../api';
import { characterKeys } from '../queryKeys';
import type { SaveLookInput } from '../types';

// 儲存造型（FR-CHAR-07）。成功後直接更新快取，下一個畫面立即顯示新造型（NFR-CHAR-01）
export function useSaveCharacterLook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveLookInput) => characterApi.saveLook(input),
    onSuccess: (look) => queryClient.setQueryData(characterKeys.look, look),
  });
}

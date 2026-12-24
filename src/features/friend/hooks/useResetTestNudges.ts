import { useQueryClient } from '@tanstack/react-query';

import { friendApi } from '../api';
import { friendKeys } from '../queryKeys';

// 開發用（首頁「測試」鈕）：重置催運動次數，好友卡片的「已催過」回到可以催
export function useResetTestNudges() {
  const queryClient = useQueryClient();
  return async () => {
    await friendApi.resetTestNudges();
    await queryClient.invalidateQueries({ queryKey: friendKeys.list });
  };
}

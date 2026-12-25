import { useQueryClient } from '@tanstack/react-query';

import { userApi } from '../api';
import { userKeys } from '../queryKeys';

// 開發用（首頁「測試」鈕）：目標與生效紀錄的測試。做完重新讀個人資料，首頁的目標與待生效標示跟著更新
export function useTestGoals() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: userKeys.all });
  return {
    // 清除目標與生效紀錄，下次設定算第一次
    clear: async () => {
      await userApi.clearTestGoals();
      await refresh();
    },
    // 讓還沒生效的目標立即生效
    apply: async () => {
      await userApi.applyTestGoals();
      await refresh();
    },
  };
}

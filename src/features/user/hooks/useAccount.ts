import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { Profile } from '@/types/api/account';

import { accountApi, type ChangePasswordRequest } from '../accountApi';
import { userKeys } from '../queryKeys';
import { clearSignedInData } from '../session';

// 修改密碼、申請與取消刪除帳號（FR-ACC-01..03）
export function useAccount() {
  const queryClient = useQueryClient();

  const changePassword = useMutation({
    mutationFn: (input: ChangePasswordRequest) => accountApi.changePassword(input),
  });

  // 後端已登出所有裝置；前端同登出一樣清掉登入狀態與快取（AC-ACC-03）
  const requestDeletion = useMutation({
    mutationFn: (password?: string) => accountApi.requestDeletion(password),
    onSuccess: () => clearSignedInData(queryClient),
  });

  // 取消後提示馬上消失，不用重新讀取個人資料（AC-ACC-04）
  const cancelDeletion = useMutation({
    mutationFn: () => accountApi.cancelDeletion(),
    onSuccess: () =>
      queryClient.setQueryData<Profile>(userKeys.profile(), (profile) =>
        profile ? { ...profile, deletionRequestedAt: null } : profile,
      ),
  });

  return { changePassword, requestDeletion, cancelDeletion };
}

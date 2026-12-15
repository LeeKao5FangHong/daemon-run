import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { userApi, type UpdateProfileRequest } from '../api';
import { userKeys } from '../queryKeys';

// 自己的個人資料與偏好（FR-PROF-01..06）。單位、時區也從這裡讀，不另外放 Context
// （30-profile-preferences design.md「單位偏好從 useProfile 推導」）
export function useProfile() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: userKeys.profile(),
    queryFn: () => userApi.getProfile(),
  });

  // 儲存後用回應寫入快取，所有畫面同一輪就更新，不再打一次 API（NFR-PROF-01）
  const mutation = useMutation({
    mutationFn: (input: UpdateProfileRequest) => userApi.updateProfile(input),
    onSuccess: (profile) => queryClient.setQueryData(userKeys.profile(), profile),
  });

  return {
    profile: query.data,
    isLoading: query.isPending,
    error: query.error,
    refetch: query.refetch,
    updateProfile: mutation.mutateAsync,
    isUpdating: mutation.isPending,
    updateError: mutation.error,
  };
}

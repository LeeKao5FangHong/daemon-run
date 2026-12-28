import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { accessKeysApi, type CreateAccessKeyRequest } from '../accessKeysApi';
import { userKeys } from '../queryKeys';

// 個人存取金鑰的列表、建立、撤銷（#247）。明文只在建立的回應裡，不放進快取
export function useAccessKeys() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: userKeys.accessKeys() });

  const query = useQuery({
    queryKey: userKeys.accessKeys(),
    queryFn: () => accessKeysApi.list(),
  });

  const create = useMutation({
    mutationFn: (input: CreateAccessKeyRequest) => accessKeysApi.create(input),
    onSuccess: invalidate,
  });

  const revoke = useMutation({
    mutationFn: (id: string) => accessKeysApi.revoke(id),
    onSuccess: invalidate,
  });

  return { keys: query.data, isLoading: query.isPending, error: query.error, create, revoke };
}

// 一把金鑰最近的呼叫（#251）；展開時才讀
export function useAccessKeyLogs(id: string, enabled: boolean) {
  const query = useQuery({
    queryKey: userKeys.accessKeyLogs(id),
    queryFn: () => accessKeysApi.listLogs(id),
    enabled,
  });
  return { logs: query.data, isLoading: query.isPending && enabled, error: query.error };
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { NotificationPrefs } from '@/types/api/account';

import { notifyApi } from '../api';
import { notifyKeys } from '../queryKeys';

export function useNotificationPrefs() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: notifyKeys.prefs, queryFn: () => notifyApi.getPrefs() });
  const save = useMutation({
    mutationFn: (prefs: NotificationPrefs) => notifyApi.savePrefs(prefs),
    // 先改畫面，失敗再還原
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey: notifyKeys.prefs });
      const previous = queryClient.getQueryData<NotificationPrefs>(notifyKeys.prefs);
      queryClient.setQueryData(notifyKeys.prefs, next);
      return { previous };
    },
    onError: (_error, _next, context) =>
      queryClient.setQueryData(notifyKeys.prefs, context?.previous),
  });
  return { query, save };
}

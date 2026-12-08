import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { notifyApi } from '../api';
import { notifyKeys } from '../queryKeys';

export function useNotifications() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: notifyKeys.all });
  const list = useInfiniteQuery({
    queryKey: notifyKeys.list,
    queryFn: ({ pageParam }) => notifyApi.getNotifications({ cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const markRead = useMutation({
    mutationFn: (id: string) => notifyApi.markRead(id),
    onSuccess: refresh,
  });
  const markAllRead = useMutation({
    mutationFn: () => notifyApi.markAllRead(),
    onSuccess: refresh,
  });
  return { list, markRead, markAllRead };
}

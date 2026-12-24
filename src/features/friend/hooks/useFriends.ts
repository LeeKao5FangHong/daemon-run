import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { ProfileDisplay } from '@/types/api/friends';

import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { friendApi } from '../api';
import { friendKeys } from '../queryKeys';

export function useFriends() {
  return useQuery({ queryKey: friendKeys.list, queryFn: () => friendApi.listFriends() });
}

export function useBlocked() {
  return useQuery({ queryKey: friendKeys.blocked, queryFn: () => friendApi.listBlocked() });
}

export function useInvite() {
  return useQuery({ queryKey: friendKeys.invite, queryFn: () => friendApi.getInvite() });
}

export function useMyDisplay() {
  return useQuery({ queryKey: friendKeys.display, queryFn: () => friendApi.getMyDisplay() });
}

export function useMyStats() {
  return useQuery({ queryKey: friendKeys.stats, queryFn: () => friendApi.getMyStats() });
}

// 好友與黑名單的變更都會影響這兩份清單，一起重新讀
function useRefreshLists() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: friendKeys.list }),
      queryClient.invalidateQueries({ queryKey: friendKeys.blocked }),
    ]);
}

export function useCreateInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => friendApi.createInvite(),
    onSuccess: (invite) => queryClient.setQueryData(friendKeys.invite, invite),
  });
}

export function useCloseInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => friendApi.closeInvite(),
    onSuccess: () => queryClient.setQueryData(friendKeys.invite, null),
  });
}

export function useRedeemInvite() {
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: (code: string) => friendApi.redeemInvite(code),
    onSuccess: refresh,
  });
}

export function useRemoveFriend() {
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: (friendId: string) => friendApi.removeFriend(friendId),
    onSuccess: refresh,
  });
}

export function useBlockFriend() {
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: (friendId: string) => friendApi.blockFriend(friendId),
    onSuccess: refresh,
  });
}

export function useUnblock() {
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: (userId: string) => friendApi.unblock(userId),
    onSuccess: refresh,
  });
}

export function useSaveRemark() {
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: ({ friendId, remark }: { friendId: string; remark: string }) =>
      friendApi.saveRemark(friendId, remark),
    onSuccess: refresh,
  });
}

export function useNudge() {
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: (friendId: string) => friendApi.nudge(friendId),
    // 列表上的按鈕要變成「已催過」
    onSettled: refresh,
  });
}

export function useSetFavorite() {
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: ({
      friendId,
      isFavorite,
    }: {
      friendId: string;
      isFavorite: boolean;
      name: string;
    }) => friendApi.setFavorite(friendId, isFavorite),
    onSuccess: (_, { isFavorite, name }) => {
      showToast(isFavorite ? zhTW.friend.list.favorited(name) : zhTW.friend.list.unfavorited(name));
      return refresh();
    },
  });
}

export function useSaveMyDisplay() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (display: ProfileDisplay) => friendApi.saveMyDisplay(display),
    onSuccess: (saved) => queryClient.setQueryData(friendKeys.display, saved),
  });
}

import { useSyncExternalStore } from 'react';

// 暫定：用記憶體記住「新獲得、還沒在角色衣櫃點選過」的服裝；
// 重新整理頁面就清空。後端（#142）完成後改成後端記錄
type NewOutfitState = { unseenIds: readonly string[] };

const EMPTY: NewOutfitState = { unseenIds: [] };
let state = EMPTY;
const listeners = new Set<() => void>();

function setState(next: NewOutfitState) {
  state = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useNewOutfits() {
  return useSyncExternalStore(subscribe, () => state);
}

// 獲得新服裝（購買成功、測試鈕）
export function markOutfitNew(id: string) {
  if (!state.unseenIds.includes(id)) setState({ unseenIds: [...state.unseenIds, id] });
}

// 在角色衣櫃看過這件服裝就算看過（何時算看過見 hooks/useNewOutfitSeen）：卡片的 NEW 消失，所有分頁、按鈕的「!」也跟著依剩下的新服裝更新
export function markOutfitSeen(id: string) {
  if (state.unseenIds.includes(id)) {
    setState({ unseenIds: state.unseenIds.filter((unseenId) => unseenId !== id) });
  }
}

export function resetNewOutfits() {
  setState(EMPTY);
}

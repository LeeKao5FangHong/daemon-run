import { useSyncExternalStore } from 'react';

import type { Badge } from './types';

// 暫定：後端判斷徽章完成前，用記憶體記住「測試」按鈕給的徽章與還沒在列表看過的徽章；
// 重新整理頁面就清空
type NewBadgeState = {
  grantedAt: Readonly<Record<string, number>>;
  unseenIds: readonly string[];
};

const EMPTY: NewBadgeState = { grantedAt: {}, unseenIds: [] };
let state = EMPTY;
const listeners = new Set<() => void>();

function setState(next: NewBadgeState) {
  state = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useNewBadges() {
  return useSyncExternalStore(subscribe, () => state);
}

export function grantBadges(ids: string[], now = Date.now()) {
  setState({
    grantedAt: { ...state.grantedAt, ...Object.fromEntries(ids.map((id) => [id, now])) },
    unseenIds: [...new Set([...state.unseenIds, ...ids])],
  });
}

// 進過徽章列表就算看過
export function markBadgesSeen() {
  if (state.unseenIds.length > 0) setState({ ...state, unseenIds: [] });
}

export function resetNewBadges() {
  setState(EMPTY);
}

export function applyGrant(badge: Badge, grantedAt: NewBadgeState['grantedAt']): Badge {
  const earnedAt = grantedAt[badge.id];
  return earnedAt === undefined ? badge : { ...badge, earnedAt, progress: badge.target };
}

import type { IncomingNudge } from '@/types/api/friends';

import { friendApi } from './api';

// 開發用（首頁「測試」鈕）：不經後端，直接讓提示小窗跳出「被好友提醒」。
// 小窗那邊（NudgeToastHost）訂閱這裡，收到就排進顯示佇列
type Listener = (nudge: IncomingNudge) => void;
const listeners = new Set<Listener>();

export function subscribeSimulatedNudge(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const FALLBACK_LOOK = { colorId: 'default', faceId: null, hatId: null, accessoryId: null };

// 用你的第一位好友的名字與造型；還沒有好友就用「小美」與預設造型
export async function simulateNudge() {
  const friends = await friendApi.listFriends().catch(() => []);
  const first = friends[0];
  const nudge: IncomingNudge = {
    id: crypto.randomUUID(),
    fromName: first?.name ?? '小美',
    fromRemark: first?.remark ?? null,
    fromLook: first?.look ?? FALLBACK_LOOK,
  };
  listeners.forEach((listener) => listener(nudge));
}

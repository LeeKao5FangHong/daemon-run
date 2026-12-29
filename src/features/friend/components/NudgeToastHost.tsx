import { useCallback, useEffect, useState } from 'react';

import { useAuth } from '@/features/user';
import type { IncomingNudge } from '@/types/api/friends';

import { friendApi } from '../api';
import { setFriendSampleOwner } from '../api.sample';
import { subscribeSimulatedNudge } from '../simulatedNudge';
import { NudgeToastStack } from './NudgeToast';

// 每 15 秒向後端取走還沒顯示的提醒，沒有推播（NFR-NOTI-02）
const POLL_MS = 15_000;

// 登入後掛在全站，被好友提醒時顯示提示小窗
export function NudgeToastHost() {
  const { status, user } = useAuth();
  const isEnabled = status === 'signedIn' && (user?.hasProfile ?? false);
  // 要在好友頁的查詢之前切換成這個帳號的範例資料；後端接上後由登入憑證決定
  setFriendSampleOwner(user?.id);
  const [queue, setQueue] = useState<IncomingNudge[]>([]);

  useEffect(() => {
    if (!isEnabled) return undefined;
    let isActive = true;
    const poll = async () => {
      try {
        const incoming = await friendApi.takeIncomingNudges();
        if (isActive && incoming.length > 0) setQueue((list) => [...list, ...incoming]);
      } catch {
        // 取不到就等下一輪
      }
    };
    void poll();
    const timer = setInterval(() => void poll(), POLL_MS);
    return () => {
      isActive = false;
      clearInterval(timer);
    };
  }, [isEnabled]);

  // 首頁「測試」鈕的「模擬被催促」
  useEffect(() => subscribeSimulatedNudge((nudge) => setQueue((list) => [...list, nudge])), []);

  const dismiss = useCallback(
    (id: string) => setQueue((list) => list.filter((item) => item.id !== id)),
    [],
  );

  return <NudgeToastStack queue={queue} onDismiss={dismiss} />;
}

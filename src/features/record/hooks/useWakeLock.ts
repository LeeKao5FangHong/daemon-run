import { useEffect } from 'react';

// 瀏覽器沒有 Wake Lock API（或非 HTTPS）時沒辦法保持常亮
export const isWakeLockSupported = () => 'wakeLock' in navigator;

// 讓螢幕保持常亮（FR-REC-09）。切到別的分頁或 App 時瀏覽器會自動解除，回來要重新要一次
export function useWakeLock(isActive: boolean) {
  useEffect(() => {
    if (!isActive || !isWakeLockSupported()) return undefined;
    let lock: WakeLockSentinel | null = null;
    let isReleased = false;

    const acquire = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const next = await navigator.wakeLock.request('screen');
        // 等待期間已經離開紀錄中畫面
        if (isReleased) await next.release();
        else lock = next;
      } catch {
        // 省電模式等情況瀏覽器會拒絕，照常計時
      }
    };

    void acquire();
    const handleVisible = () => void acquire();
    document.addEventListener('visibilitychange', handleVisible);
    return () => {
      isReleased = true;
      document.removeEventListener('visibilitychange', handleVisible);
      void lock?.release();
    };
  }, [isActive]);
}

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import type { GeoFix, LocationError, LocationSource } from '../geo/locationSource';
import { addFix, emptyTrack, startNewLeg } from '../liveTrack';

type UseGeoTrackerOptions = {
  source: LocationSource;
  isActive: boolean;
  isPaused: boolean;
  // 從暫存恢復時已有的定位點
  initialPoints?: GeoFix[];
};

// 定位追蹤（FR-REC-07、17）：訂閱定位來源，累計軌跡與即時數據；暫停期間送來的點不記進軌跡
export function useGeoTracker({
  source,
  isActive,
  isPaused,
  initialPoints = [],
}: UseGeoTrackerOptions) {
  const [track, setTrack] = useState(() => startNewLeg(initialPoints.reduce(addFix, emptyTrack())));
  // 最後一次收到定位點的時間（真實時間），判斷訊號中斷用；還沒收到為 null
  const [lastFixAt, setLastFixAt] = useState<number | null>(null);
  const [error, setError] = useState<LocationError | null>(null);
  const isPausedRef = useRef(isPaused);
  // 暫停與繼續時：暫停前最後一點與繼續後第一點不相連，閒置重新計算（依 props 調整 state）
  const [wasPaused, setWasPaused] = useState(isPaused);
  if (wasPaused !== isPaused) {
    setWasPaused(isPaused);
    setTrack(startNewLeg(track));
  }

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    if (!isActive) return undefined;
    return source.watch(
      (fix) => {
        const apply = () => {
          // 暫停中仍記下收到定位的時間，避免暫停超過 30 秒就顯示訊號中斷
          setLastFixAt(Date.now());
          setError(null);
          if (!isPausedRef.current) setTrack((current) => addFix(current, fix));
        };
        // App 在背景一陣子後 WebView 會凍結頁面：定位回呼照樣執行，但 React 排程的 render 不會跑。
        // 頁面隱藏時同步 render，暫存與 Android 常駐通知才會在背景繼續更新
        if (document.visibilityState === 'hidden') flushSync(apply);
        else apply();
      },
      (next) => setError(next),
    );
  }, [source, isActive]);

  // 開發用的「＋10 分鐘」鈕：在軌跡前面補一段，回傳整串定位點讓暫存重寫
  const prependTestLead = (lead: { points: GeoFix[]; distanceM: number }) => {
    setTrack((current) => ({
      ...current,
      points: [...lead.points, ...current.points],
      distanceM: current.distanceM + lead.distanceM,
    }));
    return [...lead.points, ...track.points];
  };

  return { track, lastFixAt, error, prependTestLead };
}

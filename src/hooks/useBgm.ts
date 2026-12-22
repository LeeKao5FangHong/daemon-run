import { useEffect } from 'react';

import { setBgm, type BgmTrack } from '@/lib/bgmPlayer';

type UseBgmOptions = {
  isPaused?: boolean;
};

// 畫面宣告要播的背景音樂，null 表示沒有；離開畫面時淡出（FR-SND-02、03、05）
export function useBgm(track: BgmTrack | null, { isPaused = false }: UseBgmOptions = {}) {
  useEffect(() => {
    if (!track) return undefined;
    setBgm(track, { isPaused });
    return () => setBgm(null);
  }, [track, isPaused]);
}

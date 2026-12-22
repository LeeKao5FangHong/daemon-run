import { useState } from 'react';
import { createPortal } from 'react-dom';

import { useBadges } from '../hooks/useBadges';
import { applyGrant, grantBadges, useNewBadges } from '../newBadgeStore';
import type { Badge } from '../types';
import { BadgeEarnedOverlay } from './BadgeEarnedOverlay';

// 暫時：首頁「測試」鈕的「獲得徽章」，模擬一次取得聖誕節等五枚徽章；
// 獲得動畫接上紀錄結果畫面後（tasks 3.1）移除。
// 回傳 play（開始播放）與 overlay（要放進畫面的獲得動畫）
export function useTestBadgeGrant() {
  const { data } = useBadges({});
  const { grantedAt } = useNewBadges();
  const [playing, setPlaying] = useState<Badge[] | null>(null);

  function play() {
    const all = (data?.items ?? []).map((badge) => applyGrant(badge, grantedAt));
    const christmas = all.find((badge) => badge.id === 'christmas-2026');
    const others = all.filter((badge) => badge.earnedAt === null && badge !== christmas);
    const granted = christmas ? [christmas, ...others.slice(0, 4)] : others.slice(0, 5);
    if (granted.length === 0) return;
    setPlaying(granted.map((badge) => ({ ...badge, earnedAt: Date.now() })));
  }

  const overlay =
    playing &&
    createPortal(
      <BadgeEarnedOverlay
        badges={playing}
        onClose={() => {
          grantBadges(playing.map((badge) => badge.id));
          setPlaying(null);
        }}
      />,
      document.body,
    );

  return { play, overlay };
}

import { useState } from 'react';
import { createPortal } from 'react-dom';

import { GiftIcon } from '@/components/icons/GiftIcon';
import { zhTW } from '@/locales/zh-TW';

import { useBadges } from '../hooks/useBadges';
import { applyGrant, grantBadges, useNewBadges } from '../newBadgeStore';
import type { Badge } from '../types';
import { BadgeEarnedOverlay } from './BadgeEarnedOverlay';

// 暫時：首頁捷徑裡的測試按鈕，模擬一次取得聖誕節等五枚徽章；
// 獲得動畫接上紀錄結果畫面後（tasks 3.1）移除
export function BadgeTestGrant({ className }: { className: string }) {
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

  return (
    <>
      <button type="button" onClick={play} className={className}>
        <GiftIcon className="mx-auto mb-1 size-12" />
        {zhTW.badge.testEarned}
      </button>
      {playing &&
        createPortal(
          <BadgeEarnedOverlay
            badges={playing}
            onClose={() => {
              grantBadges(playing.map((badge) => badge.id));
              setPlaying(null);
            }}
          />,
          document.body,
        )}
    </>
  );
}

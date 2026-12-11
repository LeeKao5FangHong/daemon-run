import { useState } from 'react';

import { Button } from '@/components/Button';
import { BadgeEarnedOverlay } from '@/features/badge';
import { sampleBadgeApi } from '@/features/badge/api.sample';
import type { Badge } from '@/features/badge';
import { zhTW } from '@/locales/zh-TW';

import { ShowcaseSection } from './ShowcaseSection';

// 取得徽章動畫的展示：用範例資料的前兩個徽章播放
export function BadgeEarnedShowcase() {
  const [playing, setPlaying] = useState<Badge[] | null>(null);
  const text = zhTW.showcase.badgeEarned;

  async function play(count: number) {
    const { items } = await sampleBadgeApi.getBadges({});
    setPlaying(items.slice(0, count));
  }

  return (
    <ShowcaseSection title={zhTW.showcase.sections.badgeEarned}>
      <div className="flex flex-wrap gap-3">
        <Button size="dialog" variant="white" onClick={() => void play(1)}>
          {text.one}
        </Button>
        <Button size="dialog" variant="white" onClick={() => void play(2)}>
          {text.two}
        </Button>
      </div>
      {playing && <BadgeEarnedOverlay badges={playing} onClose={() => setPlaying(null)} />}
    </ShowcaseSection>
  );
}

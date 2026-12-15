import { useState } from 'react';

import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { CalendarIcon } from '@/components/icons/CalendarIcon';
import { LoadingState } from '@/components/LoadingState';
import { zhTW } from '@/locales/zh-TW';

import { ShowcaseSection } from './ShowcaseSection';

// 展示用，按下後不做任何事
const handleAction = () => {};

export function StateShowcase() {
  const text = zhTW.showcase.state;
  // 展示頁沒有真的在載入，預設停住，按播放才看動畫
  const [isPlaying, setIsPlaying] = useState(false);

  return (
    <ShowcaseSection title={zhTW.showcase.sections.state}>
      <EmptyState
        icon={<CalendarIcon className="size-15" />}
        title={text.emptyTitle}
        description={text.emptyDescription}
        actionLabel={text.emptyAction}
        onAction={handleAction}
      />
      <div className="flex flex-col items-center gap-4">
        <LoadingState isLoading={isPlaying} heightClass="min-h-64" />
        <div className="flex gap-3">
          <Button size="pill" disabled={isPlaying} onClick={() => setIsPlaying(true)}>
            {text.play}
          </Button>
          <Button size="pill" disabled={!isPlaying} onClick={() => setIsPlaying(false)}>
            {text.stop}
          </Button>
        </div>
      </div>
      <ErrorState onRetry={handleAction} />
    </ShowcaseSection>
  );
}

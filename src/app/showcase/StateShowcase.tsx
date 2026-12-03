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

  return (
    <ShowcaseSection title={zhTW.showcase.sections.state}>
      <EmptyState
        icon={<CalendarIcon className="size-15" />}
        title={text.emptyTitle}
        description={text.emptyDescription}
        actionLabel={text.emptyAction}
        onAction={handleAction}
      />
      <LoadingState />
      <ErrorState onRetry={handleAction} />
    </ShowcaseSection>
  );
}

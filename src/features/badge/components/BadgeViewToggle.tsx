import { GridIcon } from '@/components/icons/GridIcon';
import { MenuIcon } from '@/components/icons/MenuIcon';
import { zhTW } from '@/locales/zh-TW';

export type BadgeViewMode = 'grid' | 'list';

type BadgeViewToggleProps = {
  viewMode: BadgeViewMode;
  onToggle: () => void;
};

export function BadgeViewToggle({ viewMode, onToggle }: BadgeViewToggleProps) {
  return (
    <button
      type="button"
      aria-label={viewMode === 'grid' ? zhTW.badge.toList : zhTW.badge.toGrid}
      onClick={onToggle}
      className="focus-ring press-bounce pointer-events-auto inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface shadow-chip hover:shadow-hover"
    >
      {viewMode === 'grid' ? <MenuIcon /> : <GridIcon />}
    </button>
  );
}

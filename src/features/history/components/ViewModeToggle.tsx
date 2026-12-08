import { GridIcon } from '@/components/icons/GridIcon';
import { MenuIcon } from '@/components/icons/MenuIcon';
import { zhTW } from '@/locales/zh-TW';

import type { ViewMode } from '../types';

type ViewModeToggleProps = {
  viewMode: ViewMode;
  onToggle: () => void;
};

export function ViewModeToggle({ viewMode, onToggle }: ViewModeToggleProps) {
  return (
    <button
      type="button"
      aria-label={viewMode === 'grid' ? zhTW.history.toList : zhTW.history.toGrid}
      onClick={onToggle}
      className="focus-ring press-bounce inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface shadow-chip hover:shadow-hover"
    >
      {viewMode === 'grid' ? <MenuIcon /> : <GridIcon />}
    </button>
  );
}

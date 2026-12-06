import type { ActivityType } from '@/types/activity';

import { RideIcon } from './icons/RideIcon';
import { RunIcon } from './icons/RunIcon';
import { WalkIcon } from './icons/WalkIcon';

type ActivityIconProps = {
  type: ActivityType;
  className?: string;
};

const ICON = {
  walk: WalkIcon,
  run: RunIcon,
  ride: RideIcon,
};

export function ActivityIcon({ type, className = 'size-4' }: ActivityIconProps) {
  const TypeIcon = ICON[type];

  return <TypeIcon className={className} />;
}

import { MoodHappyIcon } from '@/components/icons/MoodHappyIcon';
import { MoodOkIcon } from '@/components/icons/MoodOkIcon';
import { MoodSadIcon } from '@/components/icons/MoodSadIcon';
import { zhTW } from '@/locales/zh-TW';

import type { Mood } from '../types';

type MoodMarkProps = {
  mood: Mood;
  className?: string;
};

const ICON = {
  happy: MoodHappyIcon,
  neutral: MoodOkIcon,
  sad: MoodSadIcon,
};

// 圖示附文字替代（NFR-COM-06）
export function MoodMark({ mood, className = 'size-7' }: MoodMarkProps) {
  const MoodIcon = ICON[mood];

  return (
    <span className="inline-flex">
      <MoodIcon className={className} />
      <span className="sr-only">{zhTW.history.mood[mood]}</span>
    </span>
  );
}

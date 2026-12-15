import { PopupDialog } from '@/components/PopupDialog';
import { zhTW } from '@/locales/zh-TW';

import { MoodCalendar } from './MoodCalendar';

// 運動心情日曆視窗（手機版與電腦版相同）
export function MoodCalendarDialog({ onClose }: { onClose: () => void }) {
  return (
    <PopupDialog
      title={zhTW.menu.mood}
      closeLabel={zhTW.moodCalendar.close}
      onClose={onClose}
      isBare
      closeOnBackdrop
    >
      <MoodCalendar onOpenDay={onClose} onClose={onClose} />
    </PopupDialog>
  );
}

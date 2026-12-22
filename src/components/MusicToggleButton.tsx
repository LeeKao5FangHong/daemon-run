import { useSoundPrefs } from '@/hooks/useSoundPrefs';
import { zhTW } from '@/locales/zh-TW';

import { IconButton } from './IconButton';
import { MusicNoteIcon } from './icons/MusicNoteIcon';
import { MusicOffIcon } from './icons/MusicOffIcon';

// 首頁右上角的背景音樂開關，和設定裡的「背景音樂」是同一個偏好（FR-SND-12）
export function MusicToggleButton() {
  const { musicEnabled, setMusicEnabled } = useSoundPrefs();

  return (
    <IconButton
      aria-label={zhTW.nav.music}
      aria-pressed={musicEnabled}
      onClick={() => setMusicEnabled(!musicEnabled)}
    >
      {musicEnabled ? <MusicNoteIcon className="size-6" /> : <MusicOffIcon className="size-6" />}
    </IconButton>
  );
}

import { useSoundPrefs } from '@/hooks/useSoundPrefs';
import { zhTW } from '@/locales/zh-TW';

import { IconButton } from './IconButton';
import { MusicNoteIcon } from './icons/MusicNoteIcon';
import { MusicOffIcon } from './icons/MusicOffIcon';

// 首頁與計時中右上角的聲音開關：開關的是主音量，和設定裡的「主音量」是同一個偏好，
// 關閉時背景音樂與音效都沒有聲音（暫定，規格 FR-SND-12 原為只開關背景音樂）
export function MusicToggleButton() {
  const { masterEnabled, setMasterEnabled } = useSoundPrefs();

  return (
    <IconButton
      aria-label={zhTW.nav.music}
      aria-pressed={masterEnabled}
      data-music-button
      onClick={() => setMasterEnabled(!masterEnabled)}
    >
      {masterEnabled ? <MusicNoteIcon className="size-6" /> : <MusicOffIcon className="size-6" />}
    </IconButton>
  );
}

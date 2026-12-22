import { Switch } from '@/components/Switch';
import { useSoundPrefs } from '@/hooks/useSoundPrefs';
import { zhTW } from '@/locales/zh-TW';

const text = zhTW.user.personal;

// 「背景音樂」與「音效」開關，只存在這台裝置（FR-SND-01）。首頁的音符按鈕（MusicToggleButton）是同一個音樂開關
export function SoundSettings() {
  const { musicEnabled, sfxEnabled, setMusicEnabled, setSfxEnabled } = useSoundPrefs();

  return (
    <>
      <Switch label={text.music} isChecked={musicEnabled} onChange={setMusicEnabled} />
      <p className="text-small text-muted">{text.musicHint}</p>
      <hr className="my-2 border-t-2 border-primary/10" />
      <Switch label={text.sfx} isChecked={sfxEnabled} onChange={setSfxEnabled} />
      <p className="text-small text-muted">{text.sfxHint}</p>
    </>
  );
}

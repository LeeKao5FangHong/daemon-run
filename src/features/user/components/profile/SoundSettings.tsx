import { Slider } from '@/components/Slider';
import { useSoundPrefs } from '@/hooks/useSoundPrefs';
import { zhTW } from '@/locales/zh-TW';

const text = zhTW.user.personal;

// 「主音量」「背景音樂」「音效」三條音量滑桿 0–100，只存在這台裝置；0 就是關閉。
// 首頁的音符按鈕（MusicToggleButton）一樣控制背景音樂，按下去把音量拉到 0 或拉回來
export function SoundSettings() {
  const { masterVolume, musicVolume, sfxVolume, setMasterVolume, setMusicVolume, setSfxVolume } =
    useSoundPrefs();

  return (
    <>
      <Slider label={text.master} value={masterVolume} onChange={setMasterVolume} />
      <p className="text-small text-muted">{text.masterHint}</p>
      <hr className="my-2 border-t-2 border-primary/10" />
      <Slider label={text.music} value={musicVolume} onChange={setMusicVolume} />
      <p className="text-small text-muted">{text.musicHint}</p>
      <hr className="my-2 border-t-2 border-primary/10" />
      <Slider label={text.sfx} value={sfxVolume} onChange={setSfxVolume} />
      <p className="text-small text-muted">{text.sfxHint}</p>
    </>
  );
}

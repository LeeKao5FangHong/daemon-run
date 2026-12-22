import { useEffect } from 'react';

import { useSfx } from '@/hooks/useSfx';
import { unlockAudio } from '@/lib/audioEngine';
import { syncBgm } from '@/lib/bgmPlayer';
import { preloadSfx, stopSfx } from '@/lib/sfxPlayer';
import { isSfxEnabled, subscribeSoundPrefs } from '@/lib/soundPrefs';

// 外觀是按鈕的連結加上 data-sfx="button" 就有按鈕音效；搜尋框點下去也有
const BUTTON = 'button, [data-sfx="button"], input[type="search"]';
// 停用中的按鈕、開關沒有聲音（FR-SND-07）；音樂按鈕自己開關音樂，也不出聲。
// 分頁、選項、篩選（用 aria-pressed 表示選取）的點擊現在也有按鈕音效（暫定，規格原為沒有聲音）
const SILENT = ':disabled, [aria-disabled="true"], [role="switch"], [data-music-button]';
// 瀏覽器認可的使用者操作不一定相同，都試著解鎖
const UNLOCK_EVENTS = ['pointerdown', 'pointerup', 'click', 'keydown'] as const;

function isSoundingButton(target: EventTarget | null) {
  const button = target instanceof Element ? target.closest(BUTTON) : null;
  return button !== null && !button.matches(SILENT);
}

// 全 App 的聲音監聽，沒有畫面：解鎖自動播放、按鈕音效、切到背景與開關改變
export function SoundHost() {
  const { playSfx } = useSfx();

  useEffect(() => {
    const unlock = () => void unlockAudio();
    const handleClick = (event: MouseEvent) => {
      if (isSoundingButton(event.target)) playSfx('button');
    };
    const loadCommonSfx = () => preloadSfx(['button', 'error']);
    const unsubscribe = subscribeSoundPrefs(() => {
      if (isSfxEnabled()) loadCommonSfx();
      else stopSfx();
      syncBgm();
    });

    loadCommonSfx();
    // 捕獲階段：元件停止事件傳遞時也收得到
    UNLOCK_EVENTS.forEach((name) => document.addEventListener(name, unlock, true));
    document.addEventListener('click', handleClick, true);
    document.addEventListener('visibilitychange', syncBgm);
    return () => {
      unsubscribe();
      UNLOCK_EVENTS.forEach((name) => document.removeEventListener(name, unlock, true));
      document.removeEventListener('click', handleClick, true);
      document.removeEventListener('visibilitychange', syncBgm);
    };
  }, [playSfx]);

  return null;
}

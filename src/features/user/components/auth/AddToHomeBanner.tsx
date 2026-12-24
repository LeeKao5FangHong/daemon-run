import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';

import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { CloseIcon } from '@/components/icons/CloseIcon';
import { readJustRegistered } from '@/features/user/authRoutes';
import { canPromptInstall, promptInstall } from '@/features/user/installPrompt';
import { isNativeApp } from '@/lib/platform';
import { zhTW } from '@/locales/zh-TW';

import { AddToHomeDialog } from './AddToHomeDialog';

const DISMISSED_KEY = 'addToHomeBannerDismissed';

/** 用手機瀏覽器開啟（不是從主畫面開）才需要提示；App 本身就在主畫面（#238），不提示 */
function isMobileBrowser() {
  if (isNativeApp()) return false;
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as { standalone?: boolean }).standalone === true;
  return !isStandalone && /iPhone|iPad|iPod|Android/.test(navigator.userAgent);
}

// 橫幅在畫面時，把底部的提示條（Toast）往上抬，不然提示條會蓋住橫幅
function LiftToasts() {
  useEffect(() => {
    document.documentElement.style.setProperty('--toast-lift', '6.5rem');
    return () => {
      document.documentElement.style.removeProperty('--toast-lift');
    };
  }, []);
  return null;
}

// 首頁底部橫幅：還用瀏覽器開啟時提示加到主畫面，關掉後這台裝置不再顯示。
// 只放首頁，避免蓋到紀錄中的按鈕
export function AddToHomeBanner() {
  const { pathname, state } = useLocation();
  const [isDismissed, setDismissed] = useState(() => localStorage.getItem(DISMISSED_KEY) !== null);
  const [isGuideOpen, setGuideOpen] = useState(false);
  const text = zhTW.auth.addToHome;

  // 剛註冊完時已經跳出教學彈窗，不同時顯示橫幅
  if (pathname !== '/' || isDismissed || readJustRegistered(state) || !isMobileBrowser())
    return null;

  function dismiss() {
    localStorage.setItem(DISMISSED_KEY, '1');
    setDismissed(true);
  }

  return (
    <>
      <LiftToasts />
      {/* 橫幅固定在底部；墊高頁面，捲到底時最後一排按鈕不被蓋住 */}
      <div aria-hidden="true" className="h-28 print:hidden" />
      <aside
        aria-label={text.title}
        className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-105 items-center gap-3 rounded-card border-2 border-primary bg-surface px-4 py-3 text-primary shadow-card print:hidden"
      >
        <p className="flex-1 text-small">{text.banner}</p>
        <Button
          size="dialog"
          onClick={() => (canPromptInstall() ? void promptInstall() : setGuideOpen(true))}
        >
          {text.bannerAction}
        </Button>
        <IconButton aria-label={text.bannerClose} onClick={dismiss}>
          <CloseIcon />
        </IconButton>
      </aside>
      <AddToHomeDialog isOpen={isGuideOpen} onClose={() => setGuideOpen(false)} />
    </>
  );
}

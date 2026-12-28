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
const SHOW_EVENT = 'add-to-home-banner:show';

/** 測試用：不管裝置、是否關過，立刻在首頁顯示橫幅 */
export function showAddToHomeBanner() {
  localStorage.removeItem(DISMISSED_KEY);
  window.dispatchEvent(new Event(SHOW_EVENT));
}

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
  const [isForced, setForced] = useState(false);
  const text = zhTW.auth.addToHome;

  useEffect(() => {
    const show = () => {
      setForced(true);
      setDismissed(false);
    };
    window.addEventListener(SHOW_EVENT, show);
    return () => window.removeEventListener(SHOW_EVENT, show);
  }, []);

  // 剛註冊完時已經跳出教學彈窗，不同時顯示橫幅；測試按鈕強制顯示時略過裝置判斷
  if (pathname !== '/' || isDismissed) return null;
  if (!isForced && (readJustRegistered(state) || !isMobileBrowser())) return null;

  function dismiss() {
    localStorage.setItem(DISMISSED_KEY, '1');
    setDismissed(true);
  }

  return (
    <>
      <LiftToasts />
      {/* 橫幅固定浮在底部，不佔版面：不墊高頁面，首頁才不會多出一塊空白（關掉橫幅就不會蓋到內容） */}
      <aside
        aria-label={text.title}
        className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-105 items-center gap-3 rounded-card border-2 border-primary bg-surface px-4 py-3 text-primary shadow-card print:hidden"
      >
        <p className="flex-1 text-small">{text.banner}</p>
        <Button
          size="dialog"
          className="h-11! w-24!"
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

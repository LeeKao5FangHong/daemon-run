import { useState } from 'react';
import { useLocation } from 'react-router';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { IconButton } from '@/components/IconButton';
import { CloseIcon } from '@/components/icons/CloseIcon';
import { readJustRegistered } from '@/features/user/authRoutes';
import { canPromptInstall, promptInstall } from '@/features/user/installPrompt';
import { zhTW } from '@/locales/zh-TW';

import { AddToHomeIcon } from './AddToHomeIcon';
import { AddToHomeSteps } from './AddToHomeSteps';

const DISMISSED_KEY = 'addToHomeBannerDismissed';

/** 用手機瀏覽器開啟（不是從主畫面開）才需要提示 */
function isMobileBrowser() {
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as { standalone?: boolean }).standalone === true;
  return !isStandalone && /iPhone|iPad|iPod|Android/.test(navigator.userAgent);
}

// 首頁底部橫幅：還用瀏覽器開啟時提示加到主畫面，關掉後這台裝置不再顯示。
// 只放首頁，避免蓋到紀錄中的按鈕
export function AddToHomeBanner() {
  const { pathname, state } = useLocation();
  const [isDismissed, setDismissed] = useState(() => localStorage.getItem(DISMISSED_KEY) !== null);
  const [isGuideOpen, setGuideOpen] = useState(false);
  const text = zhTW.auth.addToHome;

  // 剛註冊完時已經有彈窗
  if (pathname !== '/' || isDismissed || readJustRegistered(state) || !isMobileBrowser())
    return null;

  function dismiss() {
    localStorage.setItem(DISMISSED_KEY, '1');
    setDismissed(true);
  }

  return (
    <>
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
      <Dialog
        isOpen={isGuideOpen}
        icon={<AddToHomeIcon />}
        title={text.title}
        description={<AddToHomeSteps />}
        onClose={() => setGuideOpen(false)}
      >
        <Button size="dialog" onClick={() => setGuideOpen(false)}>
          {text.gotIt}
        </Button>
      </Dialog>
    </>
  );
}

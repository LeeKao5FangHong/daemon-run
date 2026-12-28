import { use, type ReactNode } from 'react';

import { DialogFrameContext } from '@/components/dialogFrame';
import { HeaderScenery } from '@/components/HeaderScenery';
import { BackIcon } from '@/components/icons/BackIcon';
import { CloseIcon } from '@/components/icons/CloseIcon';
import { IconButton } from '@/components/IconButton';
import { PageTitleRow } from '@/components/PageTitleRow';
import { useGoBack } from '@/hooks/useGoBack';
import { zhTW } from '@/locales/zh-TW';

type SceneryPageFrameProps = {
  // 一般是文字；好友詳細頁要把備註名染成淺藍，所以也可以是節點
  title: ReactNode;
  // 沒有上一頁可回時去哪裡
  backFallback?: string;
  // 電腦版是否也鋪滿天空與山景（預設只有手機版，電腦版米白底）
  isSceneryOnDesktop?: boolean;
  // 版面同運動紀錄詳情：內容放在米白圓角卡片、寬度隨螢幕，手機版頁首右邊讓給通知與選單
  isCard?: boolean;
  // 手機版外殼右上角有按鈕（例如商店與選單）：標題列高度同運動紀錄列表（72px），並讓出按鈕位置
  hasMobileActions?: boolean;
  // 內容不限手機寬度，隨螢幕變寬（左右留白同其他頁）
  isWide?: boolean;
  // 內容（卡片）在標題列以下的空間水平、垂直置中（再往上 15px）
  isCentered?: boolean;
  // 內容下方不留空白（手機版頁面底部的 4rem 留白拿掉），內容能放得下就不會捲動
  isBottomFlush?: boolean;
  // 底部不留白時，米白底上下露出的高度一樣（商店）
  isEvenCardPadding?: boolean;
  // 手機版內容區至少撐滿到畫面底（下方不留白），讓內容自己鋪底色（例如好友列表的米白底）
  isFillHeight?: boolean;
  // 電腦版視窗裡整個底色改米白（預設白色）
  isCreamInDialog?: boolean;
  // 自訂返回（例如有未儲存的變更要先詢問）；沒給就回上一頁
  onBack?: () => void;
  // 標題列右側的按鈕
  action?: ReactNode;
  children: ReactNode;
};

// 設定、偏好設定、通知設定頁共用的版面：頁首沿用新增紀錄頁的天空與標題列。沒有設計稿，暫定
export function SceneryPageFrame({
  title,
  backFallback = '/',
  isSceneryOnDesktop = false,
  isCard = false,
  hasMobileActions = false,
  isWide = false,
  isCentered = false,
  isBottomFlush = false,
  isEvenCardPadding = false,
  isFillHeight = false,
  isCreamInDialog = false,
  onBack,
  action,
  children,
}: SceneryPageFrameProps) {
  const goBack = useGoBack(backFallback);
  const dialog = use(DialogFrameContext);

  // 在電腦版視窗裡：只有頁面自己給了返回（例如衣櫃回「我的角色」）才顯示返回
  if (dialog) {
    const hasBack = Boolean(onBack);
    return (
      <div
        className={`flex max-h-[calc(100dvh-0.75rem)] flex-col ${isCreamInDialog ? 'bg-cream' : ''}`}
      >
        <header className="flex shrink-0 items-center gap-2 px-4 pt-3 pb-1">
          {hasBack && (
            <IconButton aria-label={zhTW.nav.back} onClick={onBack}>
              <BackIcon className="size-6" />
            </IconButton>
          )}
          <h1 className="min-w-0 flex-1 truncate px-2 text-title">{title}</h1>
          {action}
          <IconButton isQuiet aria-label={dialog.closeLabel} onClick={dialog.onClose}>
            <CloseIcon />
          </IconButton>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-1 pb-4">
          {children}
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        aria-hidden="true"
        className={`absolute inset-0 overflow-hidden bg-sky-morning ${isSceneryOnDesktop ? '' : 'lg:hidden'}`}
      >
        <HeaderScenery />
      </div>
      <header className="relative z-10 mx-auto w-full max-w-240 shrink-0 px-6">
        <PageTitleRow
          title={title}
          onBack={onBack ?? goBack}
          action={action ? <div className="ml-auto">{action}</div> : undefined}
          hideBackOnDesktop
          // 右上角的通知與選單按鈕（手機版）要留位置；有自己的按鈕時推到它們左邊
          className={
            isCard || hasMobileActions ? 'max-lg:h-18 max-lg:pr-26' : action ? 'pr-26' : ''
          }
        />
      </header>
      <div
        className={`relative min-h-0 flex-1 overscroll-contain ${isFillHeight ? 'overflow-y-auto max-lg:overflow-hidden' : 'overflow-y-auto'}`}
      >
        <div
          className={`mx-auto w-full px-3.5 md:px-6 ${isCentered ? 'flex min-h-full flex-col justify-center py-4 pb-[calc(1rem+30px)]' : isBottomFlush ? 'pt-0 pb-0' : isFillHeight ? 'pt-2 pb-0 max-lg:flex max-lg:h-full max-lg:min-h-0 max-lg:flex-col lg:pb-16' : 'pt-2 pb-16'} ${isCard || isWide ? 'max-w-240' : 'max-w-100'}`}
        >
          {isCard ? (
            // 底部不留白的版面（衣櫃）上下內距也縮小，內容才放得下
            <div
              className={`rounded-card bg-cream px-3 ${isBottomFlush ? (isEvenCardPadding ? 'py-2' : 'pt-2 pb-0.5') : 'py-5'}`}
            >
              {children}
            </div>
          ) : (
            children
          )}
        </div>
      </div>
    </div>
  );
}

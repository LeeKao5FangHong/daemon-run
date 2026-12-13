import { useEffect, useRef, useState } from 'react';

import { ShareIcon } from '@/components/icons/ShareIcon';
import { zhTW } from '@/locales/zh-TW';

type ShareMenuProps = {
  title?: string;
};

const ITEM_CLASS =
  'focus-ring press-bounce flex h-11 w-full cursor-pointer items-center justify-center rounded-full px-4 text-body whitespace-nowrap hover:bg-surface-hover';

// 分享按鈕與選單：樣式同排序選單，同一張白色圓角卡向下展開；寬度與高度跟著選項內容變化
export function ShareMenu({ title }: ShareMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    if (!isOpen) return;
    const pointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const keyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setIsOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', pointerDown);
    document.addEventListener('keydown', keyDown);
    return () => {
      document.removeEventListener('pointerdown', pointerDown);
      document.removeEventListener('keydown', keyDown);
    };
  }, [isOpen]);

  function close() {
    setIsOpen(false);
    buttonRef.current?.focus();
  }

  async function shareToApp() {
    close();
    try {
      await navigator.share({ title, url: window.location.href });
    } catch {
      // 使用者取消分享：不處理
    }
  }

  // 用瀏覽器的列印功能，目的地選「另存為 PDF」
  function downloadPdf() {
    close();
    window.print();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      // 沒有複製權限：維持原樣
    }
  }

  return (
    // 外層固定佔一顆按鈕的大小，展開時蓋在內容上、不推動版面
    <div ref={ref} className="relative size-11 shrink-0 print:hidden">
      <div
        // 外框與通知鈴鐺相同（NotificationLink）：2 px 深藍邊、白底、移上去有陰影
        className={`press-bounce absolute top-0 right-0 min-w-full overflow-hidden rounded-[22px] border-2 border-primary bg-surface text-primary ${isOpen ? 'shadow-dialog' : 'hover:shadow-hover'}`}
      >
        <button
          ref={buttonRef}
          type="button"
          aria-label={zhTW.detail.share}
          aria-expanded={isOpen}
          onClick={() => {
            setCopied(false);
            setIsOpen((open) => !open);
          }}
          className="focus-ring ml-auto flex size-10 cursor-pointer items-center justify-center rounded-full"
        >
          {/* 三個圓點的圖形看起來偏右，往左 1 px */}
          <ShareIcon className="size-6 -translate-x-px" />
        </button>
        {isOpen && (
          <ul aria-label={zhTW.detail.shareMenu} className="flex w-max flex-col pb-2">
            {canShare && (
              <li>
                <button type="button" onClick={() => void shareToApp()} className={ITEM_CLASS}>
                  {zhTW.detail.shareToApp}
                </button>
              </li>
            )}
            <li>
              <button type="button" onClick={downloadPdf} className={ITEM_CLASS}>
                {zhTW.detail.downloadPdf}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => void copyLink()} className={ITEM_CLASS}>
                {copied ? zhTW.detail.linkCopied : zhTW.detail.copyLink}
              </button>
            </li>
          </ul>
        )}
      </div>
    </div>
  );
}

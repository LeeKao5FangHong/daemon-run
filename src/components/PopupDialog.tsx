import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react';

import { IconButton } from './IconButton';
import { CloseIcon } from './icons/CloseIcon';

type PopupDialogProps = {
  title: string;
  closeLabel: string;
  onClose: () => void;
  // 整個視窗就是內容本身：沒有標題列，關閉鈕由內容提供
  isBare?: boolean;
  // 只有 isBare 時有用：視窗縮成窄的一欄（例如只有一個輸入框的表單）
  isNarrow?: boolean;
  // 只有 isBare 時有用：自訂視窗寬度的 class（蓋過 isNarrow 與預設寬度）
  widthClass?: string;
  // 放在關閉鈕左邊的按鈕
  headerAction?: ReactNode;
  // 中心壓在視窗下邊框上的按鈕
  bottomAction?: ReactNode;
  // 固定在視窗下方、不跟著內容捲動的區塊（例如按鈕）
  footer?: ReactNode;
  // 點視窗外的空白處也關閉
  closeOnBackdrop?: boolean;
  // 高度跟著內容，不固定
  isFit?: boolean;
  // 加寬到內容放得下兩欄
  isWide?: boolean;
  children: ReactNode;
};

// 開啟時由下往上滑入（starting: 是開啟前的起始樣式）
const ENTER_CLASS =
  'transition-[translate,opacity] duration-300 ease-out starting:open:translate-y-24 starting:open:opacity-0 motion-reduce:transition-none';

// 電腦版用視窗開啟整頁內容（設定、運動心情日曆）；提示與確認框用 Dialog
export function PopupDialog({
  title,
  closeLabel,
  onClose,
  isBare = false,
  isNarrow = false,
  widthClass,
  headerAction,
  bottomAction,
  footer,
  isFit = false,
  isWide = false,
  closeOnBackdrop = false,
  children,
}: PopupDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !closeOnBackdrop) return undefined;
    // 遮罩的點擊會落在 dialog 本身，且座標在視窗範圍外
    const close = (event: MouseEvent) => {
      if (event.target !== dialog) return;
      const { left, right, top, bottom } = dialog.getBoundingClientRect();
      const { clientX: x, clientY: y } = event;
      if (x < left || x > right || y < top || y > bottom) onCloseRef.current();
    };
    dialog.addEventListener('click', close);
    return () => dialog.removeEventListener('click', close);
  }, [closeOnBackdrop]);

  // 用 layout effect：開啟要在畫面繪出前完成。
  // 關閉延到同一輪結束再做：開發模式的嚴格模式會立刻「清除再重跑」，若當場 close() 又 showModal()，
  // 滑入動畫會被切斷重播（看起來跳兩次）；重跑時就不用關了
  const isCleaningUp = useRef(false);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    isCleaningUp.current = false;
    if (!dialog.open) dialog.showModal();
    return () => {
      isCleaningUp.current = true;
      queueMicrotask(() => {
        if (isCleaningUp.current) dialog.close();
      });
    };
  }, []);

  if (isBare) {
    return (
      <dialog
        ref={dialogRef}
        aria-label={title}
        onCancel={(event) => {
          event.preventDefault();
          onClose();
        }}
        className={`m-auto max-h-[calc(100dvh-0.75rem)] ${widthClass ?? (isNarrow ? 'w-96' : 'w-160')} max-w-[calc(100vw-2rem)] overflow-y-auto rounded-card border-2 border-primary bg-surface p-0 text-primary shadow-dialog backdrop:bg-overlay/45 ${ENTER_CLASS}`}
      >
        {children}
      </dialog>
    );
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        // 疊在其他視窗上時只關自己
        event.stopPropagation();
        onClose();
      }}
      className={`m-auto ${isFit ? 'max-h-[min(40rem,85dvh)]' : 'h-[min(40rem,85dvh)]'} ${bottomAction ? 'overflow-visible' : 'overflow-hidden'} ${isWide ? 'w-180' : 'w-120'} max-w-[calc(100vw-2rem)] rounded-dialog border-2 border-primary bg-cream p-0 text-primary shadow-dialog backdrop:bg-overlay/45 ${ENTER_CLASS}`}
    >
      <div className={`flex flex-col ${isFit ? 'max-h-[calc(min(40rem,85dvh)-4px)]' : 'h-full'}`}>
        <div className="flex shrink-0 items-center justify-between gap-3 px-6 pt-4 pb-2">
          <h2 id={titleId} className="text-title">
            {title}
          </h2>
          <div className="flex items-center gap-2">
            {headerAction}
            <IconButton isQuiet aria-label={closeLabel} onClick={onClose}>
              <CloseIcon />
            </IconButton>
          </div>
        </div>
        <div
          className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-2 ${bottomAction ? 'pb-14' : 'pb-6'}`}
        >
          {children}
        </div>
        {footer && (
          <div className="shrink-0 border-t-2 border-primary/10 px-6 pt-4 pb-5">{footer}</div>
        )}
      </div>
      {bottomAction && (
        // -1px：定位基準在 2px 框線內側，往外移到框線中央
        <div className="absolute -bottom-px left-1/2 z-10 -translate-x-1/2 translate-y-1/2 whitespace-nowrap">
          {bottomAction}
        </div>
      )}
    </dialog>
  );
}

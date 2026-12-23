import { useId, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';

import { prefersStillness } from '@/lib/motion';

// 往下拖超過這個距離（px）放開，就收起
const DISMISS_DRAG_PX = 80;
// 位移小於這個距離（px）當成點一下，不算拖曳
const TAP_SLOP_PX = 5;

const SLIDE_OUT_MS = 250;

// 收起的動畫：呼叫端是直接把面板拿掉，所以等 React 移除後，再把同一個節點放回畫面往下滑。
// 用 popover 放在最上層：不搶焦點，滑出時也不擋操作
function slideOut(dialog: HTMLDialogElement) {
  // 瀏覽器不支援（含測試環境），或使用者要求減少動態效果時，直接消失
  if (typeof dialog.animate !== 'function' || typeof dialog.showPopover !== 'function') return;
  if (prefersStillness()) return;
  // 重新放回畫面會讓捲動位置歸零（時間滾輪），先記下來
  const scrolled = [...dialog.querySelectorAll('*')]
    .filter((node) => node.scrollTop > 0)
    .map((node) => [node, node.scrollTop] as const);

  queueMicrotask(() => {
    // 開發模式會模擬卸載一次，節點還在畫面上就不用做
    if (dialog.isConnected) return;
    const isCentered = dialog.classList.contains('animate-modal-up');
    dialog.classList.remove('animate-sheet-up', 'animate-modal-up');
    dialog.setAttribute('aria-hidden', 'true');
    dialog.setAttribute('popover', 'manual');
    dialog.inert = true;
    dialog.style.display = dialog.classList.contains('open:flex') ? 'flex' : 'block';
    dialog.style.pointerEvents = 'none';
    document.body.append(dialog);
    dialog.showPopover();
    for (const [node, top] of scrolled) node.scrollTop = top;

    const timing = { duration: SLIDE_OUT_MS, easing: 'ease-in', fill: 'forwards' } as const;
    dialog.animate({ opacity: [1, 0] }, { ...timing, pseudoElement: '::backdrop' });
    const slide = dialog.animate(
      { translate: ['0 0', isCentered ? '0 100dvh' : '0 100%'] },
      timing,
    );
    slide.addEventListener('finish', () => dialog.remove());
    slide.addEventListener('cancel', () => dialog.remove());
  });
}

type BottomSheetProps = {
  title: string;
  // 上方小橫條的無障礙名稱；置中視窗沒有小橫條
  closeLabel?: string;
  // 標題右側的按鈕
  action?: ReactNode;
  // 往下拖、點小橫條、點背景或按 Escape
  onCancel: () => void;
  children: ReactNode;
  // 整頁內容用的置中視窗：內容自己畫標題列，title 只給螢幕閱讀器
  isPage?: boolean;
  // 加在置中視窗上的 class（isPage 時）
  pageClassName?: string;
  // 置中視窗不鎖住後面的畫面：頁首的通知、選單仍可點。點背景與 Esc 照舊收起
  keepHeaderUsable?: boolean;
};

// 從畫面下方升起的面板
export function BottomSheet({
  title,
  closeLabel,
  action,
  onCancel,
  children,
  isPage,
  pageClassName = '',
  keepHeaderUsable = false,
}: BottomSheetProps) {
  const isNonModal = Boolean(isPage && keepHeaderUsable);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const dragStart = useRef<number | null>(null);
  const didDrag = useRef(false);
  const onCancelRef = useRef(onCancel);
  useLayoutEffect(() => {
    onCancelRef.current = onCancel;
  });
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  // 用 layout effect：清除時元素還在畫面上，close() 才能解除模態狀態
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    if (isNonModal) dialog.show();
    else dialog.showModal();
    // 非模態時瀏覽器不會處理 Esc；視窗裡再開的模態視窗（確認提示）自己會處理，不能連外層一起關
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (document.querySelector('dialog[open]:not([data-page-sheet])')) return;
      onCancelRef.current();
    };
    if (isNonModal) document.addEventListener('keydown', closeOnEscape);
    // 點到畫面外的半透明背景也收起（背景的點擊會落在 dialog 本身，位置在它的範圍外）
    // 在視窗裡按下、拖到外面才放開（例如選取文字）不算點背景
    let pressedOn: EventTarget | null = null;
    const rememberPress = (event: Event) => {
      pressedOn = event.target;
    };
    dialog.addEventListener('pointerdown', rememberPress);
    const closeOnBackdrop = (event: MouseEvent) => {
      const { top, bottom, left, right } = dialog.getBoundingClientRect();
      const isOutside =
        event.clientY < top ||
        event.clientY > bottom ||
        event.clientX < left ||
        event.clientX > right;
      // 鍵盤按 Enter 產生的點擊座標是 0,0，所以還要確認點到的是 dialog 本身而不是裡面的元件
      const startedInside = pressedOn !== null && pressedOn !== dialog;
      pressedOn = null;
      if (event.target === dialog && isOutside && !startedInside) {
        onCancelRef.current();
      }
    };
    dialog.addEventListener('click', closeOnBackdrop);
    return () => {
      dialog.removeEventListener('pointerdown', rememberPress);
      dialog.removeEventListener('click', closeOnBackdrop);
      document.removeEventListener('keydown', closeOnEscape);
      dialog.close();
      slideOut(dialog);
    };
  }, [isNonModal]);

  function handlePointerDown(event: PointerEvent<HTMLButtonElement>) {
    dragStart.current = event.clientY;
    didDrag.current = false;
    setIsDragging(true);
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function handlePointerMove(event: PointerEvent<HTMLButtonElement>) {
    if (dragStart.current === null) return;
    const distance = Math.max(0, event.clientY - dragStart.current);
    if (distance > TAP_SLOP_PX) didDrag.current = true;
    setDragY(distance);
  }

  function handlePointerEnd() {
    if (dragStart.current === null) return;
    dragStart.current = null;
    setIsDragging(false);
    if (dragY > DISMISS_DRAG_PX) onCancel();
    else setDragY(0);
  }

  const sheet = (
    <dialog
      ref={dialogRef}
      data-page-sheet={isNonModal ? '' : undefined}
      aria-labelledby={isPage ? undefined : titleId}
      aria-label={isPage ? title : undefined}
      onCancel={(event) => {
        // 面板裡再開的視窗取消時，事件會冒泡上來，不能連外層一起關
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        // 疊在其他視窗上時只關自己（同 Dialog）
        event.stopPropagation();
        onCancel();
      }}
      style={{
        transform: `translateY(${dragY}px)`,
        transition: isDragging ? 'none' : 'transform 200ms ease-out',
      }}
      className={`motion-reduce:animate-none border-primary text-primary shadow-dialog backdrop:bg-overlay/45 ${
        isPage
          ? `${pageClassName} ${isNonModal ? 'fixed inset-0 z-30' : ''} animate-modal-up m-auto h-fit max-h-[calc(100dvh-4rem)] w-[calc(100%-4rem)] max-w-260 flex-col overflow-hidden rounded-[28px] border-2 bg-cream py-3 open:flex print:static print:inset-0 print:bottom-auto print:m-0 print:h-auto print:max-h-none print:w-full print:max-w-none print:transform-none! print:animate-none print:overflow-visible print:rounded-none print:border-0 print:bg-white print:p-0 print:shadow-none print:backdrop:hidden`
          : 'animate-sheet-up m-0 mx-auto mt-auto w-full max-w-100 rounded-t-[28px] border-2 border-b-0 bg-surface px-5 pt-3 pb-6'
      }`}
    >
      {!isPage && (
        <button
          type="button"
          aria-label={closeLabel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onClick={() => {
            // 拖曳後放開也會觸發 click，只有真的「點一下」才收起
            if (!didDrag.current) onCancel();
          }}
          className="focus-ring -mt-1 mb-2 flex h-6 w-full shrink-0 cursor-grab touch-none items-center justify-center rounded-full active:cursor-grabbing"
        >
          <span aria-hidden="true" className="block h-1 w-10 rounded-full bg-primary/30" />
        </button>
      )}
      {!isPage && (
        <div className="flex items-center justify-between">
          <h2 id={titleId} className="text-title">
            {title}
          </h2>
          {action}
        </div>
      )}
      {children}
    </dialog>
  );

  if (!isNonModal) return sheet;
  return (
    <>
      {/* 半透明背景放在頁首下面（頁首 z-20），所以頁首不會被蓋住也不會被擋 */}
      <div
        aria-hidden="true"
        onClick={() => onCancelRef.current()}
        className="fixed inset-0 z-10 bg-overlay/45 print:hidden"
      />
      {sheet}
    </>
  );
}

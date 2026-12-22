// 入口引導（FR-EDIT-15～17），外觀依 Penpot「#25 編輯紀錄」的 25-11、25-D11
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

import { zhTW } from '@/locales/zh-TW';

import { MenuIcon } from './icons/MenuIcon';

export type EntryGuideText = { title: string; description: string };

type MenuEntryGuideProps = EntryGuideText & {
  onDismiss: () => void;
  onOpenMenu: () => void;
};

// 390px 寬的設計稿中，漢堡按鈕的中心；量不到按鈕時用這個位置
const FALLBACK = { x: 349, y: 41 };

// 畫面上看得到的那一顆漢堡按鈕（桌機的框架按鈕在手機版是隱藏的）
function findMenuButton() {
  return [...document.querySelectorAll('[data-menu-button]')]
    .map((button) => button.getBoundingClientRect())
    .find((rect) => rect.width > 0);
}

const BUTTON_CLASS =
  'focus-ring press-bounce inline-flex h-11 cursor-pointer items-center justify-center rounded-full border-2 border-primary text-body font-bold';

/** 手機版：畫面變暗、圈出漢堡按鈕並顯示提示卡 */
export function MenuEntryGuide({ title, description, onDismiss, onOpenMenu }: MenuEntryGuideProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const [anchor, setAnchor] = useState(FALLBACK);

  useLayoutEffect(() => {
    function measure() {
      const rect = findMenuButton();
      if (rect) setAnchor({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
    }
    measure();
    // 換頁當下版面可能還沒排好，下一個畫格再量一次
    const frame = requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', measure);
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto bg-overlay/60 text-primary backdrop:bg-transparent"
    >
      <span
        aria-hidden="true"
        style={{ left: anchor.x - 25, top: anchor.y - 25 }}
        className="absolute flex size-12.5 items-center justify-center rounded-full bg-cream ring-3 ring-lime"
      >
        <MenuIcon />
      </span>
      <div
        style={{ top: anchor.y + 43, right: `max(12px, calc(100% - ${anchor.x + 17}px))` }}
        className="absolute w-85.5 max-w-[calc(100%-2rem)] rounded-card bg-surface px-5 pt-5 pb-4"
      >
        <span
          aria-hidden="true"
          className="absolute -top-2 right-1 size-4 rotate-45 rounded-xs bg-surface"
        />
        <h2 id={titleId} className="text-[1.125rem] leading-tight font-bold">
          {title}
        </h2>
        <p id={descriptionId} className="mt-2.5 text-small leading-tight font-medium text-muted">
          {description}
        </p>
        <div className="mt-5.5 flex justify-end gap-2">
          <button type="button" onClick={onDismiss} className={`${BUTTON_CLASS} w-31 bg-surface`}>
            {zhTW.entryGuide.gotIt}
          </button>
          <button
            type="button"
            onClick={onOpenMenu}
            className={`${BUTTON_CLASS} w-28.5 bg-primary text-surface`}
          >
            {zhTW.entryGuide.openMenu}
          </button>
        </div>
      </div>
    </dialog>
  );
}

type ButtonHintProps = EntryGuideText & { onDismiss: () => void };

/** 桌機版：接在按鈕下方的提示，外層要是 relative */
export function ButtonHint({ title, description, onDismiss }: ButtonHintProps) {
  return (
    <output className="absolute top-full left-1/2 z-20 mt-3 block w-75.5 -translate-x-1/2 rounded-[1.125rem] bg-primary px-5 py-4 text-left text-surface">
      <span
        aria-hidden="true"
        className="absolute -top-2 left-1/2 size-4 -translate-x-1/2 rotate-45 rounded-xs bg-primary"
      />
      <span className="flex items-center justify-between gap-3">
        <span className="text-body font-bold">{title}</span>
        <button
          type="button"
          onClick={onDismiss}
          className="focus-ring shrink-0 cursor-pointer rounded-full text-small font-bold text-lime night:text-surface night:underline"
        >
          {zhTW.entryGuide.gotIt}
        </button>
      </span>
      <span className="mt-2 block text-small font-medium">{description}</span>
    </output>
  );
}

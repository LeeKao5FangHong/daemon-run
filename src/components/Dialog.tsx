import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react';

import { IconButton } from './IconButton';
import { CloseIcon } from './icons/CloseIcon';
import { StatusIcon } from './StatusIcon';

type DialogProps = {
  isOpen: boolean;
  title: ReactNode;
  description?: ReactNode;
  tone?: 'warning' | 'delete' | 'success' | 'error' | 'pending' | 'edit';
  // 自訂的提示圖示，取代 tone
  icon?: ReactNode;
  // 標題放在圖示上方（預設圖示在上）
  isTitleFirst?: boolean;
  // 三顆按鈕時改直排
  isStacked?: boolean;
  // 自訂視窗寬度的 class（預設 w-82.5）；內容較寬的視窗用
  widthClass?: string;
  // 有給時右上角多一顆關閉鈕（點視窗外的空白處任何提示窗都會關閉）
  closeLabel?: string;
  // 按鈕；第一顆在開啟時取得焦點，破壞性操作不要放第一顆
  children: ReactNode;
  onClose: () => void;
};

export function Dialog({ isOpen, ...props }: DialogProps) {
  return isOpen ? <ModalDialog {...props} /> : null;
}

function ModalDialog({
  title,
  description,
  tone,
  icon,
  isTitleFirst = false,
  isStacked = false,
  widthClass = 'w-82.5',
  closeLabel,
  children,
  onClose,
}: Omit<DialogProps, 'isOpen'>) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  // 用 layout effect：清除時元素還在畫面上，close() 才能解除模態狀態
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    dialog.showModal();
    actionsRef.current?.querySelector('button')?.focus();
    return () => dialog.close();
  }, []);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    // 遮罩的點擊會落在 dialog 本身，且座標在視窗範圍外
    const close = (event: MouseEvent) => {
      if (event.target !== dialog) return;
      const { left, right, top, bottom } = dialog.getBoundingClientRect();
      const { clientX: x, clientY: y } = event;
      if (x < left || x > right || y < top || y > bottom) onCloseRef.current();
    };
    dialog.addEventListener('click', close);
    return () => dialog.removeEventListener('click', close);
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        // 按 Esc 時由 isOpen 控制關閉
        event.preventDefault();
        // 疊在其他視窗上時只關自己
        event.stopPropagation();
        onClose();
      }}
      className={`m-auto ${widthClass} max-w-[calc(100vw-2rem)] dialog-fit rounded-dialog border-2 border-primary bg-surface p-6 text-center text-primary shadow-dialog backdrop:bg-overlay/45`}
    >
      {closeLabel && (
        <IconButton
          isQuiet
          aria-label={closeLabel}
          onClick={onClose}
          className="absolute top-2 right-2"
        >
          <CloseIcon />
        </IconButton>
      )}
      <div className="flex flex-col items-center gap-3">
        {!isTitleFirst && (icon ?? (tone && <StatusIcon tone={tone} />))}
        <h2 id={titleId} className="text-title whitespace-pre-line">
          {title}
        </h2>
        {isTitleFirst && (icon ?? (tone && <StatusIcon tone={tone} />))}
        {description && (
          <div id={descriptionId} className="text-body whitespace-pre-line">
            {description}
          </div>
        )}
        <div
          ref={actionsRef}
          className={`mt-3 flex w-full flex-wrap items-center justify-center gap-3 ${isStacked ? 'flex-col *:h-12 *:w-67.5' : ''}`}
        >
          {children}
        </div>
      </div>
    </dialog>
  );
}

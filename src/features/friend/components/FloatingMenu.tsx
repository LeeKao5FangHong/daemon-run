import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';

type FloatingMenuProps = {
  label: string;
  // 選單依這個按鈕定位
  anchorRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  children: ReactNode;
};

type Position = { top?: number; bottom?: number; right: number };

// 選單：用 fixed 定位並放進最近的跳窗（<dialog>），不會被跳窗的捲動區裁掉；
// 下方放不下就往上開；點外面、按 Esc、捲動或縮放視窗都會關閉
export function FloatingMenu({ label, anchorRef, onClose, children }: FloatingMenuProps) {
  const menuRef = useRef<HTMLUListElement>(null);
  const [position, setPosition] = useState<Position>();
  // 選單要放進的容器：錨點所在的跳窗，沒有就是 body（掛載後才讀得到錨點）
  const [host, setHost] = useState<HTMLElement>(document.body);

  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    const menu = menuRef.current;
    if (!anchor || !menu) return;
    setHost(anchor.closest('dialog') ?? document.body);
    const rect = anchor.getBoundingClientRect();
    const right = window.innerWidth - rect.right;
    const fitsBelow = rect.bottom + 4 + menu.offsetHeight <= window.innerHeight;
    setPosition(
      fitsBelow
        ? { top: rect.bottom + 4, right }
        : { bottom: window.innerHeight - rect.top + 4, right },
    );
  }, [anchorRef]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target) || anchorRef.current?.contains(target)) return;
      onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        // 只關選單，不連跳窗一起關
        event.stopPropagation();
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onClose);
    window.addEventListener('scroll', onClose, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', onClose);
      window.removeEventListener('scroll', onClose, true);
    };
  }, [anchorRef, onClose]);

  return createPortal(
    <ul
      ref={menuRef}
      role="menu"
      aria-label={label}
      style={{ position: 'fixed', visibility: position ? 'visible' : 'hidden', ...position }}
      className="z-50 flex min-w-36 flex-col rounded-card border-2 border-primary bg-surface p-1 shadow-chip"
    >
      {children}
    </ul>,
    host,
  );
}

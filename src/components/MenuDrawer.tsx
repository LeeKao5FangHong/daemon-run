import { useEffect, useRef, type ReactNode } from 'react';
import { NavLink } from 'react-router';

import { zhTW } from '@/locales/zh-TW';

import { IconButton } from './IconButton';
import { navLinkClass } from './navLinkClass';
import { CloseIcon } from './icons/CloseIcon';

type MenuItem = { to: string; label: string; icon?: ReactNode };

type MenuDrawerProps = {
  isOpen: boolean;
  items: readonly MenuItem[];
  // 放在選單最下方、上面有分隔線的項目
  footerItems?: readonly MenuItem[];
  onClose: () => void;
};

// 圖示固定占一格；沒有圖示的項目留同樣寬的空位，文字才對齊
function MenuItemContent({ item }: { item: MenuItem }) {
  return (
    <>
      <span className="flex size-6 shrink-0 items-center justify-center">{item.icon}</span>
      {item.label}
    </>
  );
}

function menuLinkClass(state: { isActive: boolean }) {
  return `flex items-center gap-3 ${navLinkClass(state)}`;
}

export function MenuDrawer({ isOpen, items, footerItems = [], onClose }: MenuDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !isOpen) return undefined;
    dialog.showModal();
    // 點面板外的半透明背景也收起（背景的點擊會落在 dialog 本身，位置在它的左側外面）
    const closeOnBackdrop = (event: MouseEvent) => {
      if (event.target === dialog && event.clientX < dialog.getBoundingClientRect().left) {
        onCloseRef.current();
      }
    };
    dialog.addEventListener('click', closeOnBackdrop);
    return () => {
      dialog.removeEventListener('click', closeOnBackdrop);
      dialog.close();
    };
  }, [isOpen]);

  // 外觀與速度比照排序面板（BottomSheet），改從右側滑入滑出。dialog 一直留在畫面上，收起時才有動畫
  return (
    <dialog
      ref={dialogRef}
      aria-label={zhTW.nav.menu}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="mr-0 ml-auto h-dvh max-h-none w-70 open:flex open:flex-col max-w-full translate-x-full rounded-l-[28px] border-2 border-r-0 border-primary bg-surface p-5 text-primary shadow-dialog transition-[translate,overlay,display] transition-discrete duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] backdrop:bg-overlay/0 backdrop:transition-[background-color,overlay,display] backdrop:transition-discrete backdrop:duration-300 open:translate-x-0 open:backdrop:bg-overlay/45 motion-reduce:transition-none motion-reduce:backdrop:transition-none starting:open:translate-x-full starting:open:backdrop:bg-overlay/0"
    >
      <div className="flex items-center justify-between">
        <p className="text-title">{zhTW.nav.menu}</p>
        <IconButton aria-label={zhTW.nav.closeMenu} onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </div>
      <nav aria-label={zhTW.nav.main} className="mt-4 flex flex-col gap-2">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={onClose}
            className={menuLinkClass}
          >
            <MenuItemContent item={item} />
          </NavLink>
        ))}
      </nav>
      {footerItems.length > 0 && (
        <nav
          aria-label={zhTW.nav.more}
          className="mt-auto flex flex-col gap-2 border-t-2 border-line pt-3"
        >
          {footerItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              // 帶查詢字串的項目是開啟面板，不是換頁，不標示為目前頁面
              className={({ isActive }) =>
                menuLinkClass({ isActive: isActive && !item.to.includes('?') })
              }
            >
              <MenuItemContent item={item} />
            </NavLink>
          ))}
        </nav>
      )}
    </dialog>
  );
}

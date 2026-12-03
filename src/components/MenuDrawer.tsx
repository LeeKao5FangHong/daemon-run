import { useEffect, useRef } from 'react';
import { NavLink } from 'react-router';

import { zhTW } from '@/locales/zh-TW';

import { IconButton } from './IconButton';
import { navLinkClass } from './navLinkClass';
import { CloseIcon } from './icons/CloseIcon';

type MenuDrawerProps = {
  isOpen: boolean;
  items: readonly { to: string; label: string }[];
  onClose: () => void;
};

export function MenuDrawer({ isOpen, items, onClose }: MenuDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !isOpen) return undefined;
    dialog.showModal();
    return () => dialog.close();
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-label={zhTW.nav.menu}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="mr-0 ml-auto h-dvh max-h-none w-70 max-w-full border-l-2 border-primary bg-surface p-4 text-primary backdrop:bg-overlay/45"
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
            className={navLinkClass}
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
    </dialog>
  );
}

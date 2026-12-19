import type { ReactNode } from 'react';

import { DialogFrameContext } from '@/components/dialogFrame';
import { PopupDialog } from '@/components/PopupDialog';
import { zhTW } from '@/locales/zh-TW';

type CharacterDialogProps = {
  onClose: () => void;
  // 目前路由的頁面（我的角色、角色衣櫃或商店）
  children: ReactNode;
};

// 電腦版的「我的角色」「角色衣櫃」「商店」用視窗開啟；頁面改成視窗樣式的頁首
export function CharacterDialog({ onClose, children }: CharacterDialogProps) {
  return (
    <PopupDialog
      title={zhTW.character.title}
      closeLabel={zhTW.character.closeDialog}
      onClose={onClose}
      isBare
      closeOnBackdrop
    >
      <DialogFrameContext value={{ onClose, closeLabel: zhTW.character.closeDialog }}>
        {children}
      </DialogFrameContext>
    </PopupDialog>
  );
}

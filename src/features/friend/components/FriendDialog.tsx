import type { ReactNode } from 'react';
import { useLocation } from 'react-router';

import { DialogFrameContext } from '@/components/dialogFrame';
import { PopupDialog } from '@/components/PopupDialog';
import { zhTW } from '@/locales/zh-TW';

type FriendDialogProps = {
  onClose: () => void;
  // 目前路由的頁面（好友、加好友或黑名單）
  children: ReactNode;
};

// 電腦版的好友畫面用跳窗開啟（和通知跳窗一樣蓋在首頁上，網址照常）；頁面改成視窗樣式的頁首
export function FriendDialog({ onClose, children }: FriendDialogProps) {
  // 加好友只有一個輸入框，視窗縮成和輸入框差不多寬
  const isNarrow = useLocation().pathname === '/friends/add';
  return (
    <PopupDialog
      title={zhTW.friend.title}
      closeLabel={zhTW.friend.closeDialog}
      onClose={onClose}
      isBare
      isNarrow={isNarrow}
      closeOnBackdrop
    >
      <DialogFrameContext value={{ onClose, closeLabel: zhTW.friend.closeDialog }}>
        {children}
      </DialogFrameContext>
    </PopupDialog>
  );
}

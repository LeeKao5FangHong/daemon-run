import { useState } from 'react';

import { canPromptInstall, promptInstall } from '@/features/user/installPrompt';
import { useMediaQuery } from '@/hooks/useMediaQuery';

import { AddToHomeDialog } from './AddToHomeDialog';

// 註冊成功畫面上詢問加到主畫面（設計稿 31b_Add_To_Home）。只在手機版出現，寬版網頁沒有這一步
export function AddToHomePrompt() {
  const isDesktop = useMediaQuery('(min-width: 64rem)');
  // 開啟時就決定要不要顯示手動說明，避免彈窗開著時內容變動
  const [canInstall] = useState(canPromptInstall);
  const [isOpen, setOpen] = useState(true);

  if (isDesktop) return null;

  return (
    <AddToHomeDialog
      isOpen={isOpen}
      showManualHint={!canInstall}
      onAccept={() => {
        if (canInstall) void promptInstall();
        setOpen(false);
      }}
      onDismiss={() => setOpen(false)}
    />
  );
}

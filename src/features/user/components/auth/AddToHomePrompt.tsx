import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { readJustRegistered } from '@/features/user/authRoutes';
import { canPromptInstall, promptInstall } from '@/features/user/installPrompt';

import { AddToHomeDialog } from './AddToHomeDialog';

// 放在 AppLayout：建立角色完成、帶 justRegistered 進首頁時詢問加到主畫面（FR-AUTH-13、AC-AUTH-14）
export function AddToHomePrompt() {
  const location = useLocation();
  const navigate = useNavigate();
  // 開啟時就決定要不要顯示手動說明，避免彈窗開著時內容變動
  const [canInstall] = useState(canPromptInstall);

  if (!readJustRegistered(location.state)) return null;

  // 清掉 router state，重新整理或返回時不再跳出
  function close() {
    void navigate(location.pathname, { replace: true, state: null });
  }

  return (
    <AddToHomeDialog
      isOpen
      showManualHint={!canInstall}
      onAccept={() => {
        if (canInstall) void promptInstall();
        close();
      }}
      onDismiss={close}
    />
  );
}

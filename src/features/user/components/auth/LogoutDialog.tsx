import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';

import cryingMascot from '@/assets/mascot/mascot-cry.svg';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { StatusIcon } from '@/components/StatusIcon';
import { Toast } from '@/components/Toast';
import { WELCOME_PATH } from '@/features/user/authRoutes';
import { useAuth } from '@/features/user/hooks/useAuth';
import { zhTW } from '@/locales/zh-TW';

const text = zhTW.auth.logout;

// 側邊選單按「登出」後的確認視窗；確認後登出並回歡迎畫面
export function LogoutDialog({ onClose }: { onClose: () => void }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();
  const dismissToast = useCallback(() => setErrorMessage(undefined), []);

  async function confirm() {
    setIsPending(true);
    try {
      await logout();
      onClose();
      void navigate(WELCOME_PATH, { replace: true });
    } catch {
      setErrorMessage(text.failed);
      setIsPending(false);
    }
  }

  return (
    <>
      <Dialog
        isOpen
        title={text.confirmTitle}
        // 最上方是警告圖示，下面接捨不得的哭哭臉
        icon={
          <>
            <StatusIcon tone="warning" />
            <img src={cryingMascot} alt="" className="h-32 w-auto" />
          </>
        }
        onClose={onClose}
      >
        {/* 第一顆按鈕開啟時取得焦點，放取消才不會按一下 Enter 就登出 */}
        <Button variant="white" size="dialog" onClick={onClose}>
          {text.cancel}
        </Button>
        <Button size="dialog" disabled={isPending} onClick={() => void confirm()}>
          {text.label}
        </Button>
      </Dialog>
      <Toast message={errorMessage} tone="error" onDismiss={dismissToast} />
    </>
  );
}

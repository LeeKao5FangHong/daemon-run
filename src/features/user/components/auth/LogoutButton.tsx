import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';

import { Button } from '@/components/Button';
import { Toast } from '@/components/Toast';
import { LOGIN_PATH } from '@/features/user/authRoutes';
import { useAuth } from '@/features/user/hooks/useAuth';
import { zhTW } from '@/locales/zh-TW';

const text = zhTW.auth.logout;

// 登出（FR-AUTH-08），放在設定頁或使用者選單。
// 用 replace 導向登入頁，並由 useAuth 清除快取，按上一頁看不到紀錄（AC-AUTH-10）
export function LogoutButton() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();
  const dismissToast = useCallback(() => setErrorMessage(undefined), []);

  async function handleClick() {
    setIsPending(true);
    try {
      await logout();
      void navigate(LOGIN_PATH, { replace: true });
    } catch {
      setErrorMessage(text.failed);
      setIsPending(false);
    }
  }

  return (
    <>
      <Button variant="white" disabled={isPending} onClick={() => void handleClick()}>
        {text.label}
      </Button>
      <Toast message={errorMessage} tone="error" onDismiss={dismissToast} />
    </>
  );
}

import { useCallback, useState } from 'react';

import mascot from '@/assets/mascot/mascot-avatar.svg';
import { Button } from '@/components/Button';
import { Toast } from '@/components/Toast';
import { zhTW } from '@/locales/zh-TW';

import { AddToHomePrompt } from './AddToHomePrompt';
import { AuthLayout } from './AuthLayout';

type RegisterSuccessPageProps = {
  // 剛從驗證信連結回來時為 true，上方顯示「已驗證完成」（AC-AUTH-06）
  isJustVerified?: boolean;
  onCreateCharacter: () => void;
};

// 信箱驗證後的註冊成功畫面，按「建立角色」進入第二步（FR-AUTH-13）
export function RegisterSuccessPage({
  isJustVerified = false,
  onCreateCharacter,
}: RegisterSuccessPageProps) {
  const text = zhTW.auth.success;
  const [toastMessage, setToastMessage] = useState<string | undefined>(
    isJustVerified ? text.verified : undefined,
  );
  const dismissToast = useCallback(() => setToastMessage(undefined), []);

  return (
    <AuthLayout
      title={text.title}
      subtitle={text.subtitle}
      // 設計稿 31_Register_Success：大的吉祥物取代成功圖示
      illustration={<img src={mascot} alt="" className="-mt-4 mb-6 w-64" />}
    >
      <Button size="xl" onClick={onCreateCharacter}>
        {text.createCharacter}
      </Button>
      <Toast message={toastMessage} onDismiss={dismissToast} position="top" />
      <AddToHomePrompt />
    </AuthLayout>
  );
}

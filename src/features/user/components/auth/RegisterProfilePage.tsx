import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';

import mascot from '@/assets/mascot/mascot-char.svg?raw';
import { Toast } from '@/components/Toast';
import { generalAuthErrorMessage } from '@/features/user/authErrors';
import type { JustRegisteredState } from '@/features/user/authRoutes';
import { toConsentInputs, withoutPending } from '@/features/user/hooks/useConsent';
import { authKeys } from '@/features/user/queryKeys';
import { authService, type CurrentUser } from '@/lib/auth';
import { zhTW } from '@/locales/zh-TW';
import { ACCOUNT_DOCUMENTS } from '@/types/legal';

import { AuthLayout } from './AuthLayout';
import { RegisterProfileForm } from './RegisterProfileForm';
import { RegisterStepper } from './RegisterStepper';

// 註冊第二步「建立角色」（FR-AUTH-02、13）。完成後進首頁，由 AppLayout 的 AddToHomePrompt 跳出加到主畫面教學
export function RegisterProfilePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();
  const dismissToast = useCallback(() => setErrorMessage(undefined), []);

  async function handleSubmit(values: Parameters<typeof authService.createProfile>[0]) {
    setIsSubmitting(true);
    try {
      // 兩份條款都勾選了才送得出來，一起記錄同意的版本（FR-AUTH-23）
      await authService.createProfile({ ...values, consents: toConsentInputs(ACCOUNT_DOCUMENTS) });
      // 先更新登入狀態，AuthGuard 才不會把首頁再導回建立角色
      queryClient.setQueryData<CurrentUser | null>(authKeys.session(), (user) =>
        user ? { ...withoutPending(user, ACCOUNT_DOCUMENTS), hasProfile: true } : user,
      );
      const state: JustRegisteredState = { justRegistered: true };
      void navigate('/', { replace: true, state });
    } catch (error) {
      setErrorMessage(generalAuthErrorMessage(error));
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title={zhTW.auth.profile.title}
      // 設計稿 05_CharacterSetup：標題下方的吉祥物
      // 直接放進 SVG，身體和臉才能做呼吸動畫（樣式在 index.css 的 .breathing-mascot）
      illustration={
        <div
          aria-hidden="true"
          className="breathing-mascot h-[min(7.5rem,15dvh)] shrink-0 [&>svg]:h-full [&>svg]:w-auto"
          // 內容是專案裡的素材檔，沒有外部輸入
          dangerouslySetInnerHTML={{ __html: mascot }}
        />
      }
      isButtonPinned
      isGroupCentered
    >
      <RegisterStepper currentStep={2} />
      <RegisterProfileForm
        onSubmit={(values) => void handleSubmit(values)}
        isSubmitting={isSubmitting}
      />
      <Toast message={errorMessage} tone="error" position="top" onDismiss={dismissToast} />
    </AuthLayout>
  );
}

import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { TurnstileWidget } from '@/components/TurnstileWidget';
import { generalAuthErrorMessage } from '@/features/user/authErrors';
import {
  LOGIN_PATH,
  readResetFlowEmail,
  VERIFY_CODE_PATH,
  type ResetFlowState,
} from '@/features/user/authRoutes';
import { useCaptchaToken } from '@/features/user/hooks/useCaptchaToken';
import type { ForgotPasswordFormValues } from '@/features/user/schemas';
import { authService } from '@/lib/auth';
import { zhTW } from '@/locales/zh-TW';
import { captchaActions } from '@/types/api/auth';

import { AuthLayout } from './AuthLayout';
import { ForgotPasswordForm } from './ForgotPasswordForm';

const text = zhTW.auth.forgotPassword;

// 忘記密碼第一步（FR-AUTH-09）。不論信箱是否註冊，API 都成功，畫面都進入輸入驗證碼（NFR-AUTH-02，AC-AUTH-11）
export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();
  const captcha = useCaptchaToken();

  async function handleSubmit({ email }: ForgotPasswordFormValues) {
    const captchaToken = captcha.consume();
    if (!captchaToken) {
      // 還沒有驗證結果：不送出，請使用者重新驗證（AC-AUTH-21）
      setErrorMessage(zhTW.auth.errors.captchaFailed);
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(undefined);
    try {
      await authService.forgotPassword(email, captchaToken);
      const state: ResetFlowState = { email };
      void navigate(VERIFY_CODE_PATH, { state });
    } catch (error) {
      setErrorMessage(generalAuthErrorMessage(error));
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title={text.title}
      subtitle={text.description}
      onBack={() => void navigate(LOGIN_PATH)}
      isCentered
    >
      <ForgotPasswordForm
        onSubmit={(values) => void handleSubmit(values)}
        isSubmitting={isSubmitting}
        errorMessage={errorMessage}
        defaultEmail={readResetFlowEmail(location.state)}
      />
      <TurnstileWidget
        ref={captcha.widgetRef}
        action={captchaActions.forgotPassword}
        onToken={captcha.onToken}
      />
    </AuthLayout>
  );
}

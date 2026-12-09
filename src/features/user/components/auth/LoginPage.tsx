import { useCallback, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { Toast } from '@/components/Toast';
import { redirectPathAfterLogin } from '@/features/user/authRoutes';
import { useAuth } from '@/features/user/hooks/useAuth';
import type { LoginFormValues } from '@/features/user/schemas';
import { ApiError } from '@/lib/apiError';
import { zhTW } from '@/locales/zh-TW';

import { AuthLayout } from './AuthLayout';
import { LoginForm } from './LoginForm';

const text = zhTW.auth.login;

// 依錯誤代碼決定提示（28-email-auth design.md「登入錯誤依錯誤代碼顯示」）
function loginErrorMessage(error: unknown): {
  credentials?: boolean;
  inline?: string;
  toast?: string;
} {
  if (error instanceof ApiError) {
    // 不區分信箱不存在或密碼錯誤（NFR-AUTH-02）
    if (error.code === 'invalid_credentials') return { credentials: true, toast: text.failedToast };
    if (error.code === 'account_locked') return { toast: text.locked };
    if (error.code === 'network') return { inline: zhTW.state.errorDescription };
  }
  return { inline: text.unknownError };
}

// 信箱與密碼登入頁（FR-AUTH-06）；成功後回到原本要去的頁面或首頁
export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCredentialsInvalid, setIsCredentialsInvalid] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();
  const [toastMessage, setToastMessage] = useState<string>();
  const dismissToast = useCallback(() => setToastMessage(undefined), []);

  async function handleSubmit(values: LoginFormValues) {
    setIsSubmitting(true);
    setIsCredentialsInvalid(false);
    setErrorMessage(undefined);
    try {
      const user = await login(values);
      void navigate(redirectPathAfterLogin(location.state, user), { replace: true });
    } catch (error) {
      const message = loginErrorMessage(error);
      setIsCredentialsInvalid(message.credentials ?? false);
      setErrorMessage(message.inline);
      setToastMessage(message.toast);
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout title={text.title}>
      <LoginForm
        onSubmit={(values) => void handleSubmit(values)}
        isSubmitting={isSubmitting}
        isCredentialsInvalid={isCredentialsInvalid}
        errorMessage={errorMessage}
      />
      {/* 設計稿 23_Login_Error：toast 在上方 */}
      <Toast message={toastMessage} tone="error" position="top" onDismiss={dismissToast} />
    </AuthLayout>
  );
}

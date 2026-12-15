import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';

import { generalAuthErrorMessage } from '@/features/user/authErrors';
import {
  FORGOT_PASSWORD_PATH,
  LOGIN_PATH,
  readResetFlowEmail,
  type LoginNotice,
  type ResetFlowState,
} from '@/features/user/authRoutes';
import { ApiError } from '@/lib/apiError';
import { authService } from '@/lib/auth';
import { zhTW } from '@/locales/zh-TW';

import { AuthLayout } from './AuthLayout';
import { ResetPasswordForm } from './ResetPasswordForm';

const text = zhTW.auth;

// 忘記密碼第三步：設定新密碼（FR-AUTH-10）。授權來自驗證碼頁設定的 Cookie（10 分鐘）
export function ResetPasswordPage() {
  const location = useLocation();
  const email = readResetFlowEmail(location.state);

  // 重新整理後沒有信箱，回到第一步重新申請
  if (!email) return <Navigate to={FORGOT_PASSWORD_PATH} replace />;
  return <ResetPasswordContent email={email} />;
}

function ResetPasswordContent({ email }: { email: string }) {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();

  function goToLogin(notice: LoginNotice) {
    void navigate(LOGIN_PATH, { replace: true, state: { notice } });
  }

  async function handleSubmit({ password }: { password: string }) {
    setIsSubmitting(true);
    setErrorMessage(undefined);
    try {
      await authService.resetPassword({ password });
      // 所有裝置都要重新登入，回登入頁用新密碼登入（AC-AUTH-13）
      goToLogin({ message: text.resetPassword.done, tone: 'success' });
    } catch (error) {
      setIsSubmitting(false);
      if (error instanceof ApiError && error.code === 'code_expired') {
        // 驗證碼通過超過 10 分鐘，等同驗證碼失效（AC-AUTH-12）
        goToLogin({ message: text.verifyCode.expired, tone: 'error' });
        return;
      }
      setErrorMessage(generalAuthErrorMessage(error));
    }
  }

  // 驗證碼已用掉，回驗證碼頁也不能再輸入；改回第一步並帶入信箱（design.md「返回圖示」）
  function handleBack() {
    const state: ResetFlowState = { email };
    void navigate(FORGOT_PASSWORD_PATH, { state });
  }

  return (
    <AuthLayout title={text.resetPassword.title} onBack={handleBack} isCentered>
      <ResetPasswordForm
        onSubmit={(values) => void handleSubmit(values)}
        isSubmitting={isSubmitting}
        errorMessage={errorMessage}
      />
    </AuthLayout>
  );
}

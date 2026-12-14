import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { Toast } from '@/components/Toast';
import { generalAuthErrorMessage } from '@/features/user/authErrors';
import { LOGIN_PATH } from '@/features/user/authRoutes';
import { ApiError } from '@/lib/apiError';
import { authService } from '@/lib/auth';
import { zhTW } from '@/locales/zh-TW';

import { AuthLayout } from './AuthLayout';
import { EmailVerifyBanner } from './EmailVerifyBanner';
import { RegisterAccountForm } from './RegisterAccountForm';
import { RegisterStepper } from './RegisterStepper';

const text = zhTW.auth;

type ToastState = { message: string; tone: 'success' | 'error' };

// 註冊第一步（FR-AUTH-01、03、04）：送出後寄驗證信，同頁顯示「請到信箱驗證」與重寄。
// 驗證連結會開啟 /register/verified，第二步在那之後
export function RegisterPage() {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEmailTaken, setIsEmailTaken] = useState(false);
  // 驗證信寄到的信箱；有值時顯示提示條
  const [sentEmail, setSentEmail] = useState<string>();
  const [isResending, setIsResending] = useState(false);
  const [toast, setToast] = useState<ToastState>();
  const dismissToast = useCallback(() => setToast(undefined), []);

  async function handleSubmit(values: { nickname: string; email: string; password: string }) {
    setIsSubmitting(true);
    setIsEmailTaken(false);
    try {
      await authService.signup(values);
      setSentEmail(values.email);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'email_taken') {
        setIsEmailTaken(true);
      } else {
        setToast({ message: generalAuthErrorMessage(error), tone: 'error' });
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResend() {
    if (!sentEmail) return;
    setIsResending(true);
    try {
      await authService.resendSignup(sentEmail);
      setToast({ message: text.emailVerify.resent, tone: 'success' });
    } catch (error) {
      setToast({ message: generalAuthErrorMessage(error), tone: 'error' });
    } finally {
      setIsResending(false);
    }
  }

  return (
    <AuthLayout
      title={text.register.title}
      subtitle={text.register.subtitle}
      isSubtitleLarge
      isButtonPinned
    >
      <RegisterStepper currentStep={1} />
      {sentEmail && (
        <EmailVerifyBanner onResend={() => void handleResend()} isResending={isResending} />
      )}
      <RegisterAccountForm
        onSubmit={(values) => void handleSubmit(values)}
        isSubmitting={isSubmitting}
        isEmailTaken={isEmailTaken}
        onGoToLogin={() => void navigate(LOGIN_PATH)}
        onChangeEmail={() => setIsEmailTaken(false)}
        footer={
          <p className="text-body whitespace-nowrap">
            {text.register.haveAccount}
            <Link
              to={LOGIN_PATH}
              className="focus-ring rounded-sm px-1 font-bold underline-offset-4 hover:underline"
            >
              {text.login.submit}
            </Link>
          </p>
        }
      />
      <Toast message={toast?.message} tone={toast?.tone} position="top" onDismiss={dismissToast} />
    </AuthLayout>
  );
}

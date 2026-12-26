import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { Toast } from '@/components/Toast';
import { generalAuthErrorMessage } from '@/features/user/authErrors';
import { LOGIN_PATH } from '@/features/user/authRoutes';
import { ApiError } from '@/lib/apiError';
import { authService } from '@/lib/auth';
import { zhTW } from '@/locales/zh-TW';

import { AuthLayout } from './AuthLayout';
import { GoogleSignInButton } from './GoogleSignInButton';
import { RegisterAccountForm } from './RegisterAccountForm';
import { RegisterStepper } from './RegisterStepper';
import { SignupSentNotice } from './SignupSentNotice';

const text = zhTW.auth;

type ToastState = { message: string; tone: 'success' | 'error' };

// 註冊第一步（FR-AUTH-01、03、04）：送出後寄驗證信，表單收起，同頁只顯示重寄按鈕與「已寄送驗證碼，請查看信箱」。
// 驗證連結會開啟 /register/verified，第二步在那之後
export function RegisterPage() {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEmailTaken, setIsEmailTaken] = useState(false);
  // 驗證信寄到的信箱；有值時表單收起、改顯示寄出提示
  const [sentEmail, setSentEmail] = useState<string>();
  // 按「上一步」回到表單時帶回的暱稱與信箱
  const [lastValues, setLastValues] = useState<{ nickname: string; email: string }>();
  const [isResending, setIsResending] = useState(false);
  const [toast, setToast] = useState<ToastState>();
  const dismissToast = useCallback(() => setToast(undefined), []);

  async function handleSubmit(values: { nickname: string; email: string; password: string }) {
    setIsSubmitting(true);
    setIsEmailTaken(false);
    try {
      await authService.signup(values);
      setSentEmail(values.email);
      setLastValues({ nickname: values.nickname, email: values.email });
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
    <>
      <AuthLayout
        title={text.register.title}
        subtitle={text.register.subtitle}
        isSubtitleLarge
        isButtonPinned
      >
        <RegisterStepper currentStep={1} />
        {sentEmail ? (
          <SignupSentNotice
            onResend={() => void handleResend()}
            isResending={isResending}
            onBack={() => setSentEmail(undefined)}
          />
        ) : (
          <RegisterAccountForm
            onSubmit={(values) => void handleSubmit(values)}
            isSubmitting={isSubmitting}
            initialValues={lastValues}
            isEmailTaken={isEmailTaken}
            onGoToLogin={() => void navigate(LOGIN_PATH)}
            onChangeEmail={() => setIsEmailTaken(false)}
            footer={
              <div className="flex w-full flex-col items-center gap-3">
                <p className="flex w-full items-center gap-3 text-small font-bold before:h-0.5 before:flex-1 before:bg-primary after:h-0.5 after:flex-1 after:bg-primary">
                  {text.register.otherMethods}
                </p>
                <GoogleSignInButton label={text.register.google} />
                <p className="text-body whitespace-nowrap">
                  {text.register.haveAccount}
                  <Link
                    to={LOGIN_PATH}
                    className="focus-ring rounded-sm px-1 font-bold underline-offset-4 hover:underline"
                  >
                    {text.login.submit}
                  </Link>
                </p>
              </div>
            }
          />
        )}
      </AuthLayout>
      {/* 放在版型外面，不佔版型裡的間距（矮螢幕少一段空隙） */}
      <Toast message={toast?.message} tone={toast?.tone} position="top" onDismiss={dismissToast} />
    </>
  );
}

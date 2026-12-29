import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';

import { SubmitButton } from '@/components/SubmitButton';
import { TurnstileWidget } from '@/components/TurnstileWidget';
import { VERIFY_CODE_LENGTH, VerifyCodeInput } from '@/components/VerifyCodeInput';
import { generalAuthErrorMessage } from '@/features/user/authErrors';
import {
  FORGOT_PASSWORD_PATH,
  LOGIN_PATH,
  maskEmail,
  readResetFlowEmail,
  RESET_PASSWORD_PATH,
  type LoginNotice,
  type ResetFlowState,
} from '@/features/user/authRoutes';
import { useCaptchaToken } from '@/features/user/hooks/useCaptchaToken';
import { ApiError } from '@/lib/apiError';
import { authService } from '@/lib/auth';
import { zhTW } from '@/locales/zh-TW';
import { captchaActions } from '@/types/api/auth';

import { AuthLayout } from './AuthLayout';

const text = zhTW.auth.verifyCode;

// 忘記密碼第二步：輸入 6 位數驗證碼（FR-AUTH-09）。依設計稿 25_Verify_Code 輸滿 6 碼後按「確認」才送出
export function VerifyCodePage() {
  const location = useLocation();
  const email = readResetFlowEmail(location.state);

  // 重新整理後沒有信箱，回到第一步重新申請
  if (!email) return <Navigate to={FORGOT_PASSWORD_PATH} replace />;
  return <VerifyCodeForm email={email} />;
}

function VerifyCodeForm({ email }: { email: string }) {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [remainingAttempts, setRemainingAttempts] = useState<number>();
  const [errorMessage, setErrorMessage] = useState<string>();
  // 「重新發送」也要通過機器人驗證（NFR-AUTH-07）
  const resendCaptcha = useCaptchaToken();

  // 驗證碼失效（過期、用過或輸錯 3 次）：回登入頁重新申請（AC-AUTH-12）
  function goBackExpired() {
    const notice: LoginNotice = { message: text.expired, tone: 'error' };
    void navigate(LOGIN_PATH, { replace: true, state: { notice } });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (code.length !== VERIFY_CODE_LENGTH) return;
    setIsSubmitting(true);
    setErrorMessage(undefined);
    try {
      await authService.verifyResetCode({ email, code });
      const state: ResetFlowState = { email };
      void navigate(RESET_PASSWORD_PATH, { replace: true, state });
    } catch (error) {
      setIsSubmitting(false);
      if (error instanceof ApiError && error.code === 'code_expired') {
        goBackExpired();
        return;
      }
      if (error instanceof ApiError && error.code === 'code_invalid') {
        // 第 3 次輸錯後已不能再試，等同失效
        if (error.remainingAttempts === 0) {
          goBackExpired();
          return;
        }
        setRemainingAttempts(error.remainingAttempts);
        setCode('');
        return;
      }
      setRemainingAttempts(undefined);
      setErrorMessage(generalAuthErrorMessage(error));
    }
  }

  async function handleResend() {
    setRemainingAttempts(undefined);
    setCode('');
    const captchaToken = resendCaptcha.consume();
    if (!captchaToken) {
      // 還沒有驗證結果：不送出，請使用者重新驗證（AC-AUTH-21）
      setErrorMessage(zhTW.auth.errors.captchaFailed);
      return;
    }
    setErrorMessage(undefined);
    try {
      await authService.forgotPassword(email, captchaToken);
    } catch (error) {
      setErrorMessage(generalAuthErrorMessage(error));
    }
  }

  return (
    <AuthLayout
      title={text.title}
      subtitle={text.sentTo(maskEmail(email))}
      onBack={() => void navigate(FORGOT_PASSWORD_PATH)}
      isCentered
    >
      <form
        noValidate
        onSubmit={(event) => void handleSubmit(event)}
        className="flex w-full flex-col items-center gap-6"
      >
        <VerifyCodeInput
          hideLabel
          value={code}
          onChange={setCode}
          remainingAttempts={remainingAttempts}
          error={errorMessage}
          onResend={() => void handleResend()}
          disabled={isSubmitting}
        />
        <SubmitButton
          size="xl"
          disabled={code.length !== VERIFY_CODE_LENGTH}
          isSubmitting={isSubmitting}
        >
          {text.submit}
        </SubmitButton>
      </form>
      <TurnstileWidget
        ref={resendCaptcha.widgetRef}
        action={captchaActions.forgotPassword}
        onToken={resendCaptcha.onToken}
      />
    </AuthLayout>
  );
}

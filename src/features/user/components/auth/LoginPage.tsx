import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';

import googleLogo from '@/assets/brand/google-g.svg';
import { Toast } from '@/components/Toast';
import { generalAuthErrorMessage } from '@/features/user/authErrors';
import {
  FORGOT_PASSWORD_PATH,
  clearPendingLoginNotice,
  peekPendingLoginNotice,
  readLoginNotice,
  REGISTER_PATH,
  redirectPathAfterLogin,
  type LoginNotice,
} from '@/features/user/authRoutes';
import {
  GOOGLE_FAILED_PARAM,
  GOOGLE_FAILED_VALUE,
  startGoogleSignIn,
} from '@/features/user/googleSignIn';
import { useAuth } from '@/features/user/hooks/useAuth';
import type { LoginFormValues } from '@/features/user/schemas';
import { ApiError } from '@/lib/apiError';
import { authService } from '@/lib/auth';
import { zhTW } from '@/locales/zh-TW';

import { AuthLayout } from './AuthLayout';
import { EmailVerifyBanner } from './EmailVerifyBanner';
import { LoginForm } from './LoginForm';

const text = zhTW.auth.login;

// 文字連結：與驗證碼的「重新發送」相同樣式
const TEXT_LINK_CLASS =
  'focus-ring rounded-sm px-1 text-body font-bold text-primary underline-offset-4 hover:underline';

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
  const [searchParams, setSearchParams] = useSearchParams();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCredentialsInvalid, setIsCredentialsInvalid] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();
  // 從驗證碼、重設密碼頁導回來時帶的提示（AC-AUTH-12、13），或刪除帳號後的刪除日期（AC-ACC-03）
  const [toast, setToast] = useState<LoginNotice | undefined>(
    () =>
      readLoginNotice(location.state) ??
      peekPendingLoginNotice() ??
      (searchParams.get(GOOGLE_FAILED_PARAM) === GOOGLE_FAILED_VALUE
        ? { message: text.googleFailed, tone: 'error' }
        : undefined),
  );
  // 在 effect 清掉，開發模式重跑初始化時仍讀得到
  useEffect(() => clearPendingLoginNotice(), []);
  // Google 登入失敗或取消時後端導回這裡並帶 ?google=failed（FR-AUTH-19、AC-AUTH-26）：提示已在上面放進 toast，這裡把參數拿掉
  useEffect(() => {
    if (searchParams.get(GOOGLE_FAILED_PARAM) !== GOOGLE_FAILED_VALUE) return;
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete(GOOGLE_FAILED_PARAM);
        return next;
      },
      { replace: true },
    );
  }, [searchParams, setSearchParams]);
  const dismissToast = useCallback(() => setToast(undefined), []);
  // 登入時回應信箱未驗證的信箱；有值時顯示提示條與重寄
  const [unverifiedEmail, setUnverifiedEmail] = useState<string>();
  const [isResending, setIsResending] = useState(false);

  async function handleResend() {
    if (!unverifiedEmail) return;
    setIsResending(true);
    try {
      await authService.resendSignup(unverifiedEmail);
      setToast({ message: zhTW.auth.emailVerify.resent, tone: 'success' });
    } catch (error) {
      setToast({ message: generalAuthErrorMessage(error), tone: 'error' });
    } finally {
      setIsResending(false);
    }
  }

  async function handleSubmit(values: LoginFormValues) {
    setIsSubmitting(true);
    setIsCredentialsInvalid(false);
    setErrorMessage(undefined);
    setUnverifiedEmail(undefined);
    try {
      const user = await login(values);
      void navigate(redirectPathAfterLogin(location.state, user), { replace: true });
    } catch (error) {
      // 信箱未驗證：提示到信箱驗證並可重寄（規格缺漏，design.md「第 5 組依 #70 的 API 串接」）
      if (error instanceof ApiError && error.code === 'email_not_verified') {
        setUnverifiedEmail(values.email);
        setIsSubmitting(false);
        return;
      }
      const message = loginErrorMessage(error);
      setIsCredentialsInvalid(message.credentials ?? false);
      setErrorMessage(message.inline);
      setToast(message.toast ? { message: message.toast, tone: 'error' } : undefined);
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout title={text.title} isCentered>
      {unverifiedEmail && (
        <EmailVerifyBanner
          message={zhTW.auth.emailVerify.notVerified}
          onResend={() => void handleResend()}
          isResending={isResending}
        />
      )}
      <LoginForm
        onSubmit={(values) => void handleSubmit(values)}
        isSubmitting={isSubmitting}
        isCredentialsInvalid={isCredentialsInvalid}
        errorMessage={errorMessage}
        passwordAction={
          <Link to={FORGOT_PASSWORD_PATH} className={TEXT_LINK_CLASS}>
            {text.forgotPassword}
          </Link>
        }
      />
      {/* 設計稿 03_Login：其他登入方式。Google 登入由後端處理（FR-AUTH-12） */}
      <div className="flex w-full flex-col items-center gap-3">
        <p className="flex w-full items-center gap-3 text-small font-bold before:h-0.5 before:flex-1 before:bg-primary after:h-0.5 after:flex-1 after:bg-primary">
          {text.otherMethods}
        </p>
        <button
          type="button"
          aria-label={text.google}
          onClick={startGoogleSignIn}
          className="focus-ring press-bounce flex h-12 w-full max-w-68 cursor-pointer items-center justify-center rounded-full bg-surface shadow-chip enabled:hover:shadow-hover"
        >
          <img src={googleLogo} alt="" className="size-5" />
        </button>
      </div>
      <p className="text-body">
        {text.noAccount}
        <Link to={REGISTER_PATH} className={TEXT_LINK_CLASS}>
          {text.register}
        </Link>
      </p>
      {/* 設計稿 23_Login_Error：toast 在上方 */}
      <Toast
        message={toast?.message}
        tone={toast?.tone}
        position="top"
        isDropIn
        onDismiss={dismissToast}
      />
    </AuthLayout>
  );
}

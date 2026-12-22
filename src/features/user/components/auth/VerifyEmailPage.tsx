import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router';

import { Button } from '@/components/Button';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { LOGIN_PATH, REGISTER_PATH, REGISTER_PROFILE_PATH } from '@/features/user/authRoutes';
import { authKeys } from '@/features/user/queryKeys';
import { ApiError } from '@/lib/apiError';
import { authService } from '@/lib/auth';
import { zhTW } from '@/locales/zh-TW';

import { AuthLayout } from './AuthLayout';
import { RegisterSuccessPage } from './RegisterSuccessPage';

const text = zhTW.auth.verifyEmail;

// 驗證信連結開啟的頁面（/register/verified?token_hash=…，網址由 supabase/templates/confirmation.html 決定）。
// 驗證成功即登入，顯示註冊成功畫面（FR-AUTH-03、13，AC-AUTH-06）
export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const tokenHash = searchParams.get('token_hash') ?? '';
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data, error, isPending, refetch } = useQuery({
    queryKey: authKeys.verifyEmail(tokenHash),
    queryFn: async () => {
      const user = await authService.verifyEmail(tokenHash);
      // 驗證後已登入，接下來的建立角色頁要看得到登入狀態
      queryClient.setQueryData(authKeys.session(), user);
      return user;
    },
    enabled: tokenHash !== '',
    // 連結只能用一次，不重試也不重新取得
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const isLinkInvalid =
    tokenHash === '' || (error instanceof ApiError && error.code === 'verification_link_invalid');

  if (isLinkInvalid) {
    return (
      <AuthLayout title={text.invalidTitle} subtitle={text.invalidDescription}>
        <div className="flex w-full flex-col items-center gap-3">
          <Button size="xl" onClick={() => void navigate(REGISTER_PATH)}>
            {text.register}
          </Button>
          <Button size="xl" variant="white" onClick={() => void navigate(LOGIN_PATH)}>
            {text.goToLogin}
          </Button>
        </div>
      </AuthLayout>
    );
  }

  if (error) return <ErrorState onRetry={() => void refetch()} />;
  if (isPending || !data) return <LoadingState />;

  return (
    <RegisterSuccessPage
      isJustVerified
      onCreateCharacter={() => void navigate(REGISTER_PROFILE_PATH)}
    />
  );
}

import { Button } from '@/components/Button';
import { InfoIcon } from '@/components/icons/InfoIcon';
import { zhTW } from '@/locales/zh-TW';

type EmailVerifyBannerProps = {
  onResend: () => void;
  isResending?: boolean;
  // 預設「請到信箱驗證」；登入時信箱未驗證改用「請先到信箱完成驗證」
  message?: string;
};

const text = zhTW.auth.emailVerify;

// 註冊第一步送出後的「請到信箱驗證」提示條與重寄按鈕（FR-AUTH-03，AC-AUTH-05）。
// 只負責畫面，重寄由頁面呼叫 API
export function EmailVerifyBanner({
  onResend,
  isResending = false,
  message = text.message,
}: EmailVerifyBannerProps) {
  return (
    <output className="flex w-full max-w-85.5 items-center gap-3 rounded-card border-2 border-primary bg-sky px-4 py-3 text-primary">
      <InfoIcon className="size-5" />
      <p className="flex-1 text-body">{message}</p>
      <Button
        size="pill"
        variant="white"
        className="night:text-white"
        disabled={isResending}
        onClick={onResend}
      >
        {text.resend}
      </Button>
    </output>
  );
}

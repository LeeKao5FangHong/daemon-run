import { Button } from '@/components/Button';
import { InfoIcon } from '@/components/icons/InfoIcon';
import { zhTW } from '@/locales/zh-TW';

type EmailVerifyBannerProps = {
  onResend: () => void;
  isResending?: boolean;
};

const text = zhTW.auth.emailVerify;

// 註冊第一步送出後的「請到信箱驗證」提示條與重寄按鈕（FR-AUTH-03，AC-AUTH-05）。
// 重寄的 API 等 #64，這裡只負責畫面
export function EmailVerifyBanner({ onResend, isResending = false }: EmailVerifyBannerProps) {
  return (
    <output className="flex w-full max-w-85.5 items-center gap-3 rounded-card border-2 border-primary bg-sky px-4 py-3 text-primary">
      <InfoIcon className="size-5" />
      <p className="flex-1 text-body">{text.message}</p>
      <Button size="pill" variant="white" disabled={isResending} onClick={onResend}>
        {text.resend}
      </Button>
    </output>
  );
}

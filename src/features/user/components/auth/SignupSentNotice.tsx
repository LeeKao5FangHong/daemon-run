import { Button } from '@/components/Button';
import { InfoIcon } from '@/components/icons/InfoIcon';
import { zhTW } from '@/locales/zh-TW';

type SignupSentNoticeProps = {
  onResend: () => void;
  isResending?: boolean;
  // 回到欄位都在的畫面
  onBack: () => void;
};

const text = zhTW.auth.emailVerify;

// 註冊第一步送出後取代表單的畫面（FR-AUTH-03，AC-AUTH-05）：
// 藍色提示框置中，裡面是「已寄送驗證碼，請查看信箱」，換行後是「沒收到驗證信？」重寄按鈕；
// 「上一步」比照表單的「下一步」，固定在畫面下方。重寄由頁面呼叫 API
export function SignupSentNotice({ onResend, isResending = false, onBack }: SignupSentNoticeProps) {
  return (
    <div className="flex w-full flex-1 flex-col items-center gap-6">
      <div className="flex w-full flex-1 items-center justify-center max-md:min-h-0">
        {/* 同登入頁「請先到信箱完成驗證」提示條的樣子：藍底、深藍框、資訊圖示 */}
        <output className="flex w-full max-w-85.5 flex-col items-center gap-3 rounded-card border-2 border-primary bg-sky px-4 py-4 text-center text-primary">
          <span className="flex items-center justify-center gap-3">
            <InfoIcon className="size-5 shrink-0" />
            <p className="text-body">{text.sent}</p>
          </span>
          <Button size="pill" variant="white" disabled={isResending} onClick={onResend}>
            {text.resend}
          </Button>
        </output>
      </div>
      <div className="flex w-full shrink-0 flex-col items-center">
        <Button size="xl" onClick={onBack}>
          {text.back}
        </Button>
      </div>
    </div>
  );
}

import { useLayoutEffect, useRef, useState } from 'react';

import mascot from '@/assets/mascot/mascot-avatar.svg';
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

// 群組離上方內容的最小距離（px）
const MIN_SPACE = 16;

// 註冊第一步送出後取代表單的畫面（FR-AUTH-03，AC-AUTH-05）：
// 藍色提示框，裡面是「已寄送驗證碼，請查看信箱」，換行後是「沒收到驗證信？」重寄按鈕；
// 「上一步」在提示框下方。重寄由頁面呼叫 API
export function SignupSentNotice({ onResend, isResending = false, onBack }: SignupSentNoticeProps) {
  const slotRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(MIN_SPACE);

  // 群組盡量置中整個畫面；上方有標題與步驟列時，離它們至少 16 px，不壓到別的資訊（畫面放不下就捲動）
  useLayoutEffect(() => {
    function place() {
      const slot = slotRef.current;
      const group = groupRef.current;
      const page = slot?.closest('main');
      if (!slot || !group || !page) return;
      const slotTop = slot.getBoundingClientRect().top - page.getBoundingClientRect().top;
      const wanted = page.clientHeight / 2 - group.offsetHeight / 2 - slotTop;
      setOffset(Math.max(MIN_SPACE, Math.round(wanted)));
    }
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, []);

  return (
    <div ref={slotRef} className="flex w-full flex-col items-center" style={{ paddingTop: offset }}>
      <div
        ref={groupRef}
        // 提示框與按鈕的間距：畫面夠大 60 px，隨寬度、高度縮小，最少 16 px
        className="flex w-full flex-col items-center gap-[max(1rem,min(3.75rem,15.38vw,calc(1rem+var(--squeeze)*0.1833)))]"
      >
        <div className="flex w-full flex-col items-center gap-4">
          {/* 歡迎頁角色的靜態版（眼睛不動），大小是歡迎頁角色的一半 */}
          <img
            src={mascot}
            alt=""
            aria-hidden="true"
            className="h-auto w-[min(10.5rem,46vw,20dvh)]"
          />
          <p className="mb-3.5 text-center text-[1.25rem] leading-snug font-bold text-primary">
            {text.closeHint}
          </p>
          {/* 同登入頁「請先到信箱完成驗證」提示條的樣子：藍底、深藍框、資訊圖示 */}
          <output className="flex w-full max-w-85.5 flex-col items-center gap-3 rounded-card border-2 border-primary bg-sky px-4 py-4 text-center text-primary">
            <span className="flex items-center justify-center gap-3">
              <InfoIcon className="size-5 shrink-0" />
              <p className="text-body">{text.sent}</p>
            </span>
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
        </div>
        <Button size="xl" className="shrink-0" onClick={onBack}>
          {text.back}
        </Button>
      </div>
    </div>
  );
}

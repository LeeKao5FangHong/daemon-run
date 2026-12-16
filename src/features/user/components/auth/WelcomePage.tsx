import { useNavigate } from 'react-router';

import { Button } from '@/components/Button';
import { ENTRY_PATH } from '@/features/user/authRoutes';
import { zhTW } from '@/locales/zh-TW';

import { WelcomeMascot } from './WelcomeMascot';

// 未登入開啟 App 先看到的歡迎畫面，每次都顯示（FR-AUTH-14，設計稿 01_Welcome）
export function WelcomePage() {
  const text = zhTW.auth.welcome;
  const navigate = useNavigate();

  return (
    <main className="flex h-dvh flex-col items-center overflow-y-auto px-4 pb-16 text-center text-primary night:text-white">
      {/* 標題上方的空白：畫面夠高時 21% 高度，不夠高時先縮它，「開始」才能一直停在離底 64 px */}
      <div aria-hidden="true" className="min-h-3 shrink basis-[clamp(3rem,21dvh,11rem)]" />
      <hgroup className="flex flex-col items-center gap-5 tracking-[0.1em]">
        <h1 className="text-[clamp(1.75rem,9.5vw,2.375rem)] leading-tight font-bold">
          {text.title}
        </h1>
        <p className="text-title whitespace-pre-line">{text.subtitle}</p>
      </hgroup>
      <WelcomeMascot className="mt-4 mb-4 w-[min(21rem,92vw,40dvh)] shrink-0" />
      {/* shrink-0：畫面再矮也不壓縮按鈕高度，放不下就捲動 */}
      <Button
        size="xl"
        className="mt-auto shrink-0 night:bg-ink night:text-white"
        onClick={() => navigate(ENTRY_PATH)}
      >
        {text.start}
      </Button>
    </main>
  );
}

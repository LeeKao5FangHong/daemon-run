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
    <main className="flex h-dvh flex-col items-center overflow-y-auto px-4 pt-[clamp(3rem,21dvh,11rem)] pb-16 text-center text-primary">
      <hgroup className="flex flex-col items-center gap-5 tracking-[0.1em]">
        <h1 className="text-[clamp(1.75rem,9.5vw,2.375rem)] leading-tight font-bold">
          {text.title}
        </h1>
        <p className="text-title whitespace-pre-line">{text.subtitle}</p>
      </hgroup>
      <WelcomeMascot className="mt-4 w-[min(21rem,92vw,40dvh)] shrink-0" />
      <Button size="xl" className="mt-auto" onClick={() => navigate(ENTRY_PATH)}>
        {text.start}
      </Button>
    </main>
  );
}

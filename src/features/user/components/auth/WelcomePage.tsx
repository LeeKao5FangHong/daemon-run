import { useNavigate } from 'react-router';

import mascot from '@/assets/mascot/mascot-avatar.png';
import { Button } from '@/components/Button';
import { ENTRY_PATH } from '@/features/user/authRoutes';
import { zhTW } from '@/locales/zh-TW';

// 未登入開啟 App 先看到的歡迎畫面，每次都顯示（FR-AUTH-14，設計稿 01_Welcome）
export function WelcomePage() {
  const text = zhTW.auth.welcome;
  const navigate = useNavigate();

  return (
    <main className="flex min-h-dvh flex-col items-center px-4 pt-44 pb-16 text-center text-primary">
      <hgroup className="flex flex-col items-center gap-5 tracking-[0.1em]">
        <h1 className="text-[clamp(1.75rem,9.5vw,2.375rem)] leading-tight font-bold">
          {text.title}
        </h1>
        <p className="text-title whitespace-pre-line">{text.subtitle}</p>
      </hgroup>
      <img src={mascot} alt="" className="mt-4 w-[min(21rem,92vw)]" />
      <Button size="xl" className="mt-auto" onClick={() => navigate(ENTRY_PATH)}>
        {text.start}
      </Button>
    </main>
  );
}

import { useNavigate } from 'react-router';

import mascot from '@/assets/mascot/mascot-fall.svg';
import { Button } from '@/components/Button';
import { zhTW } from '@/locales/zh-TW';

const text = zhTW.notFound;

// 找不到頁面（404）：不需要登入；按「回首頁」，未登入時由首頁的守門導向歡迎頁。
// 背景由路由的 AuthBackground 提供
export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <main className="relative flex h-dvh flex-col items-center justify-center gap-6 overflow-y-auto px-9 py-12 text-center text-primary">
      <img src={mascot} alt="" className="w-[min(18rem,80vw,36dvh)] shrink-0" />
      <hgroup className="flex flex-col items-center gap-3 tracking-[0.1em]">
        <p aria-hidden="true" className="text-display leading-none">
          {text.code}
        </p>
        <h1 className="text-title">{text.title}</h1>
        <p className="text-body">{text.description}</p>
      </hgroup>
      <Button size="xl" className="shrink-0" onClick={() => void navigate('/')}>
        {text.backHome}
      </Button>
    </main>
  );
}

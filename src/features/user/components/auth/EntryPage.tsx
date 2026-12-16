import { useNavigate } from 'react-router';

import { Button } from '@/components/Button';
import { LOGIN_PATH, REGISTER_PATH } from '@/features/user/authRoutes';
import { zhTW } from '@/locales/zh-TW';

// 歡迎畫面按「開始」後的入口：新玩家去註冊、已有帳號去登入（FR-AUTH-14，設計稿 02_Entry）
export function EntryPage() {
  const text = zhTW.auth.entry;
  const navigate = useNavigate();

  return (
    <main className="flex h-dvh flex-col items-center overflow-y-auto px-9 pt-[clamp(4rem,26dvh,14rem)] text-center text-primary">
      {/* 這句比按鈕群往下 60 px：用上方留白而不是位移，畫面再矮兩者也不會重疊；
          下面的間距扣掉這 60 px，畫面夠高時按鈕位置不變，最少留 16 px */}
      <h1 className="mt-15 text-title tracking-[0.1em]">{text.slogan}</h1>
      <div className="mt-[max(1rem,calc(clamp(3rem,19dvh,10rem)-3.75rem))] flex flex-col items-center gap-5">
        <Button size="xl" variant="secondary" onClick={() => navigate(REGISTER_PATH)}>
          {text.newPlayer}
        </Button>
        <Button size="xl" onClick={() => navigate(LOGIN_PATH)}>
          {text.login}
        </Button>
      </div>
    </main>
  );
}

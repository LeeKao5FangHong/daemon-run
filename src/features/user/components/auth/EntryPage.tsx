import { useNavigate } from 'react-router';

import { Button } from '@/components/Button';
import { LOGIN_PATH, REGISTER_PATH } from '@/features/user/authRoutes';
import { zhTW } from '@/locales/zh-TW';

// 歡迎畫面按「開始」後的入口：新玩家去註冊、已有帳號去登入（FR-AUTH-14，設計稿 02_Entry）
export function EntryPage() {
  const text = zhTW.auth.entry;
  const navigate = useNavigate();

  return (
    <main className="flex min-h-dvh flex-col items-center px-9 pt-56 text-center text-primary">
      <h1 className="text-title tracking-[0.1em]">{text.slogan}</h1>
      <div className="mt-40 flex flex-col items-center gap-5">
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

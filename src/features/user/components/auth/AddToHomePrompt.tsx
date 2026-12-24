import { useLocation, useNavigate } from 'react-router';

import { readJustRegistered } from '@/features/user/authRoutes';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { isNativeApp } from '@/lib/platform';

import { AddToHomeDialog } from './AddToHomeDialog';

// 放在 AppLayout：建立角色完成、帶 justRegistered 進首頁時跳出加到主畫面教學（FR-AUTH-13、AC-AUTH-14）。
// 不放在註冊成功畫面：那個網址帶著一次性的驗證碼，加到主畫面後打開會顯示「驗證連結已失效」。
// 只在手機版出現，寬版網頁沒有這一步；App 本身就在主畫面，也沒有這一步（#238）
export function AddToHomePrompt() {
  const location = useLocation();
  const navigate = useNavigate();
  const isDesktop = useMediaQuery('(min-width: 64rem)');

  if (!readJustRegistered(location.state) || isDesktop || isNativeApp()) return null;

  // 清掉 router state，重新整理或返回時不再跳出
  function close() {
    void navigate(location.pathname, { replace: true, state: null });
  }

  return <AddToHomeDialog isOpen onClose={close} />;
}

import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';

import {
  REAUTH_DELETE_VALUE,
  REAUTH_FAILED_VALUE,
  REAUTH_PARAM,
} from '@/features/user/googleSignIn';
import { useAccount } from '@/features/user/hooks/useAccount';
import { useUnits } from '@/features/user/hooks/useUnits';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { showDeletionScheduledNotice } from './deletionDate';

const text = zhTW.user.account;

// 沒有密碼的帳號用 Google 確認完後，後端導回設定頁並帶 ?reauth=。
// delete：確認成功，自動申請刪除帳號（AC-ACC-16）；failed：取消或失敗，帳號不變，只顯示提示。
// 放在設定頁最外層，帳號設定區塊收合時也會處理；不畫任何東西
export function GoogleReauthHandler() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { requestDeletion } = useAccount();
  const { timezone } = useUnits();
  const reauth = searchParams.get(REAUTH_PARAM);
  // 開發模式會重跑 effect，一次回來只能申請一次
  const handled = useRef(false);

  useEffect(() => {
    if (reauth !== REAUTH_DELETE_VALUE && reauth !== REAUTH_FAILED_VALUE) return;
    if (handled.current) return;
    handled.current = true;
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete(REAUTH_PARAM);
        return next;
      },
      { replace: true },
    );
    if (reauth === REAUTH_FAILED_VALUE) {
      showToast(text.googleConfirmFailed, 'error');
      return;
    }
    requestDeletion.mutate(undefined, {
      // 已自動登出，AuthGuard 會導向登入頁，上方顯示刪除日期
      onSuccess: ({ deletionScheduledAt }) =>
        showDeletionScheduledNotice(deletionScheduledAt, timezone),
      onError: () => showToast(text.googleConfirmFailed, 'error'),
    });
  }, [reauth, requestDeletion, setSearchParams, timezone]);

  return null;
}

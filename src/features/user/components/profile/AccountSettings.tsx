import { useCallback, useContext, useState } from 'react';

import googleLogo from '@/assets/brand/google-g.svg';
import { Button } from '@/components/Button';
import { LogoutIcon } from '@/components/icons/LogoutIcon';
import { TextField } from '@/components/TextField';
import { Toast } from '@/components/Toast';
import { AuthContext } from '@/features/user/authContext';
import { useProfile } from '@/features/user/hooks/useProfile';
import { zhTW } from '@/locales/zh-TW';

import { LogoutDialog } from '../auth/LogoutDialog';

const text = zhTW.user.account;

// 帳號設定：信箱只能看；Google 登入是後續（FR-AUTH-12），先顯示未連接，按下只提示即將開放
export function AccountSettings() {
  // 顯示登入中的帳號；沒有登入狀態時（測試）用個人資料的信箱
  const { profile } = useProfile();
  const email = useContext(AuthContext)?.user?.email ?? profile?.email ?? '';
  const [message, setMessage] = useState<string>();
  const [isLogoutOpen, setLogoutOpen] = useState(false);
  const dismiss = useCallback(() => setMessage(undefined), []);

  return (
    <>
      <div className="@container">
        <div className="grid gap-4 @xl:grid-cols-2 @xl:items-end">
          <TextField
            label={text.email}
            type="email"
            value={email}
            readOnly
            disabled
            className="max-w-none"
          />
          <div className="flex min-h-12 items-center gap-8">
            <button
              type="button"
              onClick={() => setMessage(zhTW.auth.login.googleComingSoon)}
              className="focus-ring press-bounce flex h-12 cursor-pointer items-center gap-2 rounded-full border-2 border-primary bg-surface px-5 text-body font-bold hover:shadow-hover"
            >
              <img src={googleLogo} alt="" className="size-5" />
              {text.google}
            </button>
            <span className="text-small text-muted">{text.notConnected}</span>
          </div>
          <Button
            variant="white"
            className="justify-self-center text-error! @xl:col-span-2"
            onClick={() => setLogoutOpen(true)}
          >
            <LogoutIcon />
            {zhTW.menu.logout}
          </Button>
          {isLogoutOpen && <LogoutDialog onClose={() => setLogoutOpen(false)} />}
        </div>
      </div>
      <Toast message={message} tone="error" onDismiss={dismiss} />
    </>
  );
}

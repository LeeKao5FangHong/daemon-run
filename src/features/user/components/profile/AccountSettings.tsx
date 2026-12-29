import { useCallback, useContext, useId, useState } from 'react';

import googleLogo from '@/assets/brand/google-g.svg';
import { Button } from '@/components/Button';
import { LogoutIcon } from '@/components/icons/LogoutIcon';
import { SectionTitle } from '@/components/SectionTitle';
import { TextField } from '@/components/TextField';
import { Toast } from '@/components/Toast';
import { AuthContext } from '@/features/user/authContext';
import { startGoogleReauthForDeletion } from '@/features/user/googleSignIn';
import { useAccount } from '@/features/user/hooks/useAccount';
import { useProfile } from '@/features/user/hooks/useProfile';
import { useUnits } from '@/features/user/hooks/useUnits';
import { ApiError } from '@/lib/apiError';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';
import type { ChangePasswordRequest } from '@/types/api/auth';

import { ChangePasswordForm } from '../account/ChangePasswordForm';
import { ConfirmGoogleDialog } from '../account/ConfirmGoogleDialog';
import { ConfirmPasswordDialog } from '../account/ConfirmPasswordDialog';
import { DeleteAccountDialog } from '../account/DeleteAccountDialog';
import { showDeletionScheduledNotice } from '../account/deletionDate';
import { LogoutDialog } from '../auth/LogoutDialog';
import { AccessKeySection } from '../account/AccessKeySection';

const text = zhTW.user.account;

const isWrongPassword = (error: unknown) =>
  error instanceof ApiError && error.code === 'invalid_password';

type DeleteStep = 'closed' | 'explain' | 'password' | 'google';

// 帳號設定：信箱只能看；Google 只顯示連接狀態，MVP 不在這裡手動連接或解除（暫定）。
// 用 Google 建立且沒設過密碼的帳號沒有密碼可改，不顯示修改密碼（FR-ACC-14）。
// 修改密碼、刪除帳號（FR-ACC-01、02）沒有設計稿，版面與文字暫定
export function AccountSettings() {
  // 顯示登入中的帳號；沒有登入狀態時（測試）用個人資料的信箱
  const { profile } = useProfile();
  const user = useContext(AuthContext)?.user;
  const email = user?.email ?? profile?.email ?? '';
  // 沒有登入狀態時（測試）當作一般的信箱密碼帳號
  const hasPassword = user?.hasPassword ?? true;
  const isGoogleLinked = user?.googleLinked ?? false;
  const accountHeadingId = useId();
  const [message, setMessage] = useState<string>();
  const [isLogoutOpen, setLogoutOpen] = useState(false);
  const dismiss = useCallback(() => setMessage(undefined), []);

  return (
    <>
      <div className="@container">
        <div className="grid gap-4 @xl:grid-cols-2 @xl:items-end">
          <section
            aria-labelledby={accountHeadingId}
            className="flex flex-col gap-4 @xl:col-span-2"
          >
            <SectionTitle
              as="h3"
              id={accountHeadingId}
              isMobileOnly
              className="text-body font-bold"
            >
              {text.accountSection}
            </SectionTitle>
            <div className="grid gap-4 @xl:grid-cols-2 @xl:items-end">
              <TextField
                label={text.email}
                type="email"
                value={email}
                readOnly
                disabled
                className="max-w-none"
              />
              <div className="flex min-h-12 items-center gap-3">
                <img src={googleLogo} alt="" className="size-5" />
                <span className="text-body font-bold">{text.google}</span>
                <span className="text-small text-muted">
                  {isGoogleLinked ? text.connected : text.notConnected}
                </span>
              </div>
            </div>
            {hasPassword && <PasswordSection onError={setMessage} />}
          </section>
          <AccessKeySection onError={setMessage} />
          <DeleteSection hasPassword={hasPassword} />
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

// 修改密碼（FR-ACC-01）：預設鎖定，按密碼那一列的筆才能改；改好後鎖回去（同個人資料）
function PasswordSection({ onError }: { onError: (message: string) => void }) {
  const [isEditing, setIsEditing] = useState(false);
  const { changePassword } = useAccount();
  // 成功後換一個 key，表單清空重來
  const [formKey, setFormKey] = useState(0);
  const [currentPasswordError, setCurrentPasswordError] = useState<string>();

  const submit = (values: ChangePasswordRequest) => {
    setCurrentPasswordError(undefined);
    changePassword.mutate(values, {
      onSuccess: () => {
        setFormKey((key) => key + 1);
        showToast(text.passwordChanged);
        setIsEditing(false);
      },
      onError: (error) => {
        // 目前密碼錯誤標在欄位上，其他欄位保留（AC-ACC-01）
        if (isWrongPassword(error)) setCurrentPasswordError(text.wrongCurrentPassword);
        else onError(text.actionFailed);
      },
    });
  };

  return (
    <section aria-label={text.changePassword} className="flex flex-col gap-4 @xl:col-span-2">
      <ChangePasswordForm
        // 取消編輯時丟掉沒送出的輸入
        key={`${formKey}${isEditing}`}
        isEditing={isEditing}
        onEditToggle={() => setIsEditing(!isEditing)}
        onSubmit={submit}
        isSubmitting={changePassword.isPending}
        currentPasswordError={currentPasswordError}
      />
    </section>
  );
}

// 刪除帳號：先說明待刪除期，再輸入密碼（FR-ACC-02）；沒有密碼的帳號改用 Google 重新確認（FR-ACC-14）
function DeleteSection({ hasPassword }: { hasPassword: boolean }) {
  const headingId = useId();
  const { timezone } = useUnits();
  const { requestDeletion } = useAccount();
  const [step, setStep] = useState<DeleteStep>('closed');
  const [error, setError] = useState<string>();

  const close = () => {
    setStep('closed');
    setError(undefined);
  };

  const confirm = (password: string) => {
    setError(undefined);
    requestDeletion.mutate(password, {
      // 已自動登出，AuthGuard 會導向登入頁；登入頁上方顯示刪除日期（AC-ACC-03）。
      // 不自己換頁：登出狀態還沒傳到 AuthGuard 前進登入頁，會被當成已登入導回首頁
      onSuccess: ({ deletionScheduledAt }) =>
        showDeletionScheduledNotice(deletionScheduledAt, timezone),
      onError: (deleteError) =>
        setError(isWrongPassword(deleteError) ? text.wrongPassword : text.actionFailed),
    });
  };

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 border-t border-line pt-4 @xl:col-span-2"
    >
      <SectionTitle as="h3" id={headingId} isMobileOnly className="text-body font-bold">
        {text.deleteSection}
      </SectionTitle>
      <p className="text-small">{text.deleteHint}</p>
      <Button variant="danger" className="self-center" onClick={() => setStep('explain')}>
        {text.deleteAccount}
      </Button>
      <DeleteAccountDialog
        isOpen={step === 'explain'}
        onContinue={() => setStep(hasPassword ? 'password' : 'google')}
        onClose={close}
      />
      <ConfirmPasswordDialog
        isOpen={step === 'password'}
        confirmLabel={text.confirmDelete}
        onConfirm={confirm}
        onClose={close}
        isSubmitting={requestDeletion.isPending}
        error={error}
      />
      <ConfirmGoogleDialog
        isOpen={step === 'google'}
        onConfirm={startGoogleReauthForDeletion}
        onClose={close}
      />
    </section>
  );
}

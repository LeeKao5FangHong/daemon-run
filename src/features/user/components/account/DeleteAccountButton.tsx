import { useState, type ReactNode } from 'react';

import { startGoogleReauthForDeletion } from '@/features/user/googleSignIn';
import { useAccount } from '@/features/user/hooks/useAccount';
import { useUnits } from '@/features/user/hooks/useUnits';
import { ApiError } from '@/lib/apiError';
import { zhTW } from '@/locales/zh-TW';

import { ConfirmGoogleDialog } from './ConfirmGoogleDialog';
import { ConfirmPasswordDialog } from './ConfirmPasswordDialog';
import { DeleteAccountDialog } from './DeleteAccountDialog';
import { showDeletionScheduledNotice } from './deletionDate';

type DeleteAccountButtonProps = {
  hasPassword: boolean;
  // 開啟流程的按鈕，樣式由使用的畫面決定
  renderTrigger: (open: () => void) => ReactNode;
};

type DeleteStep = 'closed' | 'explain' | 'password' | 'google';

const text = zhTW.user.account;

// 刪除帳號的流程：先說明待刪除期，再輸入密碼（FR-ACC-02）；沒有密碼的帳號改用 Google 重新確認（FR-ACC-14）。
// 設定的帳號設定與條款同意畫面共用（FR-CONS-06）
export function DeleteAccountButton({ hasPassword, renderTrigger }: DeleteAccountButtonProps) {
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
        setError(
          deleteError instanceof ApiError && deleteError.code === 'invalid_password'
            ? text.wrongPassword
            : text.actionFailed,
        ),
    });
  };

  return (
    <>
      {renderTrigger(() => setStep('explain'))}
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
    </>
  );
}

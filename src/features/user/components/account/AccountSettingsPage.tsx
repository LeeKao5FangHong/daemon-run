import { useCallback, useId, useState } from 'react';
import { useNavigate } from 'react-router';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Toast } from '@/components/Toast';
import { LOGIN_PATH, type LoginNotice } from '@/features/user/authRoutes';
import { UserPageFrame } from '@/features/user/components/UserPageFrame';
import { useAccount } from '@/features/user/hooks/useAccount';
import { useUnits } from '@/features/user/hooks/useUnits';
import { ApiError } from '@/lib/apiError';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';
import type { ChangePasswordRequest } from '@/types/api/auth';

import { ChangePasswordForm } from './ChangePasswordForm';
import { ConfirmPasswordDialog } from './ConfirmPasswordDialog';
import { DeleteAccountDialog } from './DeleteAccountDialog';
import { toMonthDay } from './deletionDate';

const text = zhTW.user.account;

const isWrongPassword = (error: unknown) =>
  error instanceof ApiError && error.code === 'invalid_password';

type DeleteStep = 'closed' | 'explain' | 'password';

// 帳號設定：修改密碼、刪除帳號（FR-ACC-01、02）；沒有設計稿，版面與文字暫定
export function AccountSettingsPage() {
  const navigate = useNavigate();
  const passwordHeadingId = useId();
  const deleteHeadingId = useId();
  const { timezone } = useUnits();
  const { changePassword, requestDeletion } = useAccount();
  // 成功後換一個 key，表單清空重來
  const [formKey, setFormKey] = useState(0);
  const [currentPasswordError, setCurrentPasswordError] = useState<string>();
  const [deleteStep, setDeleteStep] = useState<DeleteStep>('closed');
  const [deleteError, setDeleteError] = useState<string>();
  const [toastMessage, setToastMessage] = useState<string>();
  const dismissToast = useCallback(() => setToastMessage(undefined), []);

  const submitPassword = (values: ChangePasswordRequest) => {
    setCurrentPasswordError(undefined);
    changePassword.mutate(values, {
      onSuccess: () => {
        setFormKey((key) => key + 1);
        showToast(text.passwordChanged);
      },
      onError: (error) => {
        // 目前密碼錯誤標在欄位上，其他欄位保留（AC-ACC-01）
        if (isWrongPassword(error)) setCurrentPasswordError(text.wrongCurrentPassword);
        else setToastMessage(text.actionFailed);
      },
    });
  };

  const closeDelete = () => {
    setDeleteStep('closed');
    setDeleteError(undefined);
  };

  const confirmDelete = (password: string) => {
    setDeleteError(undefined);
    requestDeletion.mutate(password, {
      // 已自動登出；登入頁上方顯示刪除日期（AC-ACC-03）
      onSuccess: ({ deletionScheduledAt }) => {
        const notice: LoginNotice = {
          message: text.deletionScheduled(...toMonthDay(deletionScheduledAt, timezone)),
          tone: 'success',
        };
        void navigate(LOGIN_PATH, { replace: true, state: { notice } });
      },
      onError: (error) =>
        setDeleteError(isWrongPassword(error) ? text.wrongPassword : text.actionFailed),
    });
  };

  return (
    <UserPageFrame title={text.title}>
      <div className="flex flex-col gap-4">
        <Card className="max-w-none">
          <section aria-labelledby={passwordHeadingId} className="flex flex-col gap-4">
            <h2 id={passwordHeadingId} className="text-body font-bold">
              {text.changePassword}
            </h2>
            <ChangePasswordForm
              key={formKey}
              onSubmit={submitPassword}
              isSubmitting={changePassword.isPending}
              currentPasswordError={currentPasswordError}
            />
          </section>
        </Card>
        <Card className="max-w-none">
          <section aria-labelledby={deleteHeadingId} className="flex flex-col gap-3">
            <h2 id={deleteHeadingId} className="text-body font-bold">
              {text.deleteSection}
            </h2>
            <p className="text-small">{text.deleteHint}</p>
            <Button
              variant="danger"
              className="self-center"
              onClick={() => setDeleteStep('explain')}
            >
              {text.deleteAccount}
            </Button>
          </section>
        </Card>
      </div>
      <DeleteAccountDialog
        isOpen={deleteStep === 'explain'}
        onContinue={() => setDeleteStep('password')}
        onClose={closeDelete}
      />
      <ConfirmPasswordDialog
        isOpen={deleteStep === 'password'}
        confirmLabel={text.confirmDelete}
        onConfirm={confirmDelete}
        onClose={closeDelete}
        isSubmitting={requestDeletion.isPending}
        error={deleteError}
      />
      <Toast message={toastMessage} tone="error" onDismiss={dismissToast} />
    </UserPageFrame>
  );
}

import { useState } from 'react';

import { SubmitButton } from '@/components/SubmitButton';
import { ToastHost } from '@/components/ToastHost';
import { generalAuthErrorMessage } from '@/features/user/authErrors';
import { useAuth } from '@/features/user/hooks/useAuth';
import { useConsent } from '@/features/user/hooks/useConsent';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';
import type { LegalDocument } from '@/types/legal';

import { DeleteAccountButton } from '../account/DeleteAccountButton';
import { GoogleReauthHandler } from '../account/GoogleReauthHandler';
import { AuthLayout } from '../auth/AuthLayout';
import { LogoutDialog } from '../auth/LogoutDialog';
import { ConsentCheckboxes } from './ConsentCheckboxes';

const text = zhTW.legal;

const TEXT_BUTTON =
  'focus-ring h-11 cursor-pointer rounded-full px-4 text-body font-bold underline-offset-4 hover:underline';

// 既有帳號與條款改版時的同意畫面（FR-CONS-05、06）。同意後 ConsentGate 直接顯示原本的頁面，不換網址
export function ConsentPage({ documents }: { documents: readonly LegalDocument[] }) {
  const { user } = useAuth();
  const [agreed, setAgreed] = useState<LegalDocument[]>([]);
  const [isLogoutOpen, setLogoutOpen] = useState(false);
  const agree = useConsent();

  const submit = () =>
    agree.mutate(documents, {
      onError: (error) => showToast(generalAuthErrorMessage(error), 'error'),
    });

  return (
    <AuthLayout title={text.consentTitle} subtitle={text.consentText} isCentered>
      <form
        className="flex w-full flex-col items-center gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <ConsentCheckboxes documents={documents} agreed={agreed} onChange={setAgreed} />
        <SubmitButton
          size="xl"
          disabled={documents.some((document) => !agreed.includes(document))}
          isSubmitting={agree.isPending}
        >
          {text.agreeAndContinue}
        </SubmitButton>
      </form>
      <div className="flex flex-col items-center gap-1 pt-2">
        <p className="text-center text-small">{text.declineHint}</p>
        <div className="flex items-center">
          <button type="button" className={TEXT_BUTTON} onClick={() => setLogoutOpen(true)}>
            {zhTW.menu.logout}
          </button>
          <DeleteAccountButton
            hasPassword={user?.hasPassword ?? true}
            renderTrigger={(open) => (
              <button type="button" className={`${TEXT_BUTTON} text-error`} onClick={open}>
                {zhTW.user.account.deleteAccount}
              </button>
            )}
          />
        </div>
      </div>
      {isLogoutOpen && <LogoutDialog onClose={() => setLogoutOpen(false)} />}
      {/* 用 Google 確認刪除後會回到設定頁，那時仍在這個畫面，要在這裡接手（FR-ACC-14） */}
      <GoogleReauthHandler />
      <ToastHost />
    </AuthLayout>
  );
}

import { useCallback, useState } from 'react';

import { Card } from '@/components/Card';
import { ErrorState } from '@/components/ErrorState';
import { HeaderScenery } from '@/components/HeaderScenery';
import { LoadingState } from '@/components/LoadingState';
import { PageTitleRow } from '@/components/PageTitleRow';
import { Toast } from '@/components/Toast';
import { useProfile } from '@/features/user/hooks/useProfile';
import { useGoBack } from '@/hooks/useGoBack';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';
import type { UpdateProfileRequest } from '@/types/api/account';

import { ProfileForm } from './ProfileForm';

const text = zhTW.user.profile;

// 個人資料頁（FR-PROF-01..03）。頁首沿用新增紀錄頁的天空與標題列；沒有設計稿
export function ProfilePage() {
  const goBack = useGoBack('/');

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div aria-hidden="true" className="absolute inset-0 overflow-hidden bg-sky-morning lg:hidden">
        <HeaderScenery />
      </div>
      <header className="relative mx-auto w-full max-w-240 shrink-0 px-6">
        <PageTitleRow title={text.title} onBack={goBack} />
      </header>
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-100 px-3.5 pt-2 pb-16 md:px-6">
          <ProfileContent />
        </div>
      </div>
    </div>
  );
}

function ProfileContent() {
  const { profile, isLoading, refetch, updateProfile, isUpdating } = useProfile();
  const [saveError, setSaveError] = useState<string>();
  const dismissError = useCallback(() => setSaveError(undefined), []);

  if (isLoading) return <LoadingState />;
  if (!profile) return <ErrorState onRetry={() => void refetch()} />;

  const save = async (changes: UpdateProfileRequest) => {
    try {
      await updateProfile(changes);
      showToast(zhTW.toast.saved);
    } catch {
      // 表單沒有重設，使用者輸入的值留著（NFR-COM-08）
      setSaveError(text.saveFailed);
    }
  };

  return (
    <Card>
      <ProfileForm
        // 儲存成功後快取換成新資料，表單以新的值重新開始
        key={JSON.stringify(profile)}
        defaultValues={profile}
        unitSystem={profile.unitSystem}
        onSubmit={(changes) => void save(changes)}
        isSubmitting={isUpdating}
      />
      <Toast message={saveError} tone="error" onDismiss={dismissError} />
    </Card>
  );
}

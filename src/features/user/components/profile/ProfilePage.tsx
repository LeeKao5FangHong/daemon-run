import { useCallback, useState } from 'react';

import { Card } from '@/components/Card';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { Toast } from '@/components/Toast';
import { UserPageFrame } from '@/features/user/components/UserPageFrame';
import { useProfile } from '@/features/user/hooks/useProfile';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';
import type { UpdateProfileRequest } from '@/types/api/account';

import { ProfileForm } from './ProfileForm';
import { SettingsLinks } from './SettingsLinks';

// 個人資料頁（FR-PROF-01..03）；沒有設計稿，版面與文字暫定
export function ProfilePage() {
  return (
    <UserPageFrame title={zhTW.user.profile.title}>
      <div className="flex flex-col gap-4">
        <ProfileContent />
        <SettingsLinks />
      </div>
    </UserPageFrame>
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
      setSaveError(zhTW.user.saveFailed);
    }
  };

  return (
    <Card className="max-w-none">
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

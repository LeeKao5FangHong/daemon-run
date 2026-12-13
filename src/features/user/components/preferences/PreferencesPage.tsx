import { useCallback, useState } from 'react';

import { ActivityTypePicker } from '@/components/ActivityTypePicker';
import { Card } from '@/components/Card';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { Toast } from '@/components/Toast';
import { PROFILE_PATH } from '@/features/user/authRoutes';
import { UnitSystemPicker } from '@/features/user/components/UnitSystemPicker';
import { UserPageFrame } from '@/features/user/components/UserPageFrame';
import { useProfile } from '@/features/user/hooks/useProfile';
import { zhTW } from '@/locales/zh-TW';
import type { UpdateProfileRequest } from '@/types/api/account';

// 偏好設定頁（FR-PROF-04、05）：選了就儲存，只送出改的那一項。每日目標等 #97 規格合併後加上。
// 沒有設計稿，版面與文字暫定
export function PreferencesPage() {
  return (
    <UserPageFrame title={zhTW.user.preferences.title} backTo={PROFILE_PATH}>
      <PreferencesContent />
    </UserPageFrame>
  );
}

function PreferencesContent() {
  const { profile, isLoading, refetch, updateProfile, isUpdating } = useProfile();
  const [saveError, setSaveError] = useState<string>();
  const dismissError = useCallback(() => setSaveError(undefined), []);

  if (isLoading) return <LoadingState />;
  if (!profile) return <ErrorState onRetry={() => void refetch()} />;

  // 失敗時快取沒變，畫面自然回到原本的選項
  const save = (changes: UpdateProfileRequest) =>
    updateProfile(changes).catch(() => setSaveError(zhTW.user.saveFailed));

  return (
    <Card className="max-w-none">
      <div className="flex flex-col gap-6">
        <UnitSystemPicker
          value={profile.unitSystem}
          onChange={(unitSystem) => void save({ unitSystem })}
          disabled={isUpdating}
        />
        <ActivityTypePicker
          label={zhTW.user.fields.defaultActivityType}
          value={profile.defaultActivityType}
          onChange={(defaultActivityType) => void save({ defaultActivityType })}
          disabled={isUpdating}
        />
      </div>
      <Toast message={saveError} tone="error" onDismiss={dismissError} />
    </Card>
  );
}

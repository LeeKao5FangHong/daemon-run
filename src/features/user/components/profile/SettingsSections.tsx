import { use, useCallback, useState } from 'react';

import { CollapsibleCard } from '@/components/CollapsibleCard';
import { ErrorState } from '@/components/ErrorState';
import { PencilIcon } from '@/components/icons/PencilIcon';
import { LoadingState } from '@/components/LoadingState';
import { Toast } from '@/components/Toast';
import { NotificationSettingsContent } from '@/features/notify';
import { useProfile } from '@/features/user/hooks/useProfile';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';
import type { UpdateProfileRequest } from '@/types/api/account';

import { GoogleReauthHandler } from '../account/GoogleReauthHandler';
import { AccountSettings } from './AccountSettings';
import { SettingsExtraContext } from './settingsExtra';
import { PersonalSettings } from './PersonalSettings';
import { GoalSettings } from './GoalSettings';
import { ProfileForm } from './ProfileForm';

// 設定的內容：帳號、個人資料（FR-PROF-01..03）、設定目標（FR-PROF-06）、通知設定和個人偏好（含單位、預設活動類型，FR-PROF-04、05）可展開的區塊。設定頁和首頁的設定視窗共用
export type SettingsSection = 'profile' | 'goal' | 'notify';

export function SettingsSections({ openSection }: { openSection?: SettingsSection }) {
  // 個人資料預設鎖定，按筆才能改；存好後鎖回去
  const [isEditing, setIsEditing] = useState(false);
  const extraSections = use(SettingsExtraContext);
  // 手機版的設定不放其他功能的區塊（好友的「我的個人狀態」改從好友頁進入）
  const isDesktop = useMediaQuery('(min-width: 1024px)');

  return (
    <div className="flex flex-col gap-4">
      <GoogleReauthHandler />
      <CollapsibleCard title={zhTW.user.account.title} isLazy>
        <AccountSettings />
      </CollapsibleCard>
      <CollapsibleCard
        title={zhTW.user.profile.title}
        defaultOpen={openSection === 'profile'}
        action={
          <button
            type="button"
            aria-label={zhTW.user.profile.edit}
            aria-pressed={isEditing}
            onClick={() => setIsEditing(!isEditing)}
            className={`focus-ring press-bounce flex size-11 cursor-pointer items-center justify-center rounded-full ${isEditing ? 'bg-primary text-surface' : ''}`}
          >
            <PencilIcon />
          </button>
        }
      >
        <ProfileContent isEditing={isEditing} onSaved={() => setIsEditing(false)} />
      </CollapsibleCard>
      <CollapsibleCard title={zhTW.user.goal.title} isLazy defaultOpen={openSection === 'goal'}>
        <GoalSettings />
      </CollapsibleCard>
      {isDesktop && extraSections}
      <CollapsibleCard title={zhTW.notify.settings} isLazy defaultOpen={openSection === 'notify'}>
        <NotificationSettingsContent />
      </CollapsibleCard>
      <CollapsibleCard title={zhTW.user.personal.title} isLazy>
        <PersonalSettings />
      </CollapsibleCard>
    </div>
  );
}

type ProfileContentProps = {
  isEditing: boolean;
  onSaved: () => void;
};

function ProfileContent({ isEditing, onSaved }: ProfileContentProps) {
  const { profile, isLoading, refetch, updateProfile, isUpdating } = useProfile();
  const [saveError, setSaveError] = useState<string>();
  const dismissError = useCallback(() => setSaveError(undefined), []);

  if (isLoading) return <LoadingState />;
  if (!profile) return <ErrorState onRetry={() => void refetch()} />;

  const save = async (changes: UpdateProfileRequest) => {
    try {
      await updateProfile(changes);
      showToast(zhTW.toast.saved);
      onSaved();
    } catch {
      // 表單沒有重設，使用者輸入的值留著（NFR-COM-08）
      setSaveError(zhTW.user.saveFailed);
    }
  };

  return (
    <>
      <ProfileForm
        // 儲存成功後快取換成新資料，表單以新的值重新開始；取消編輯也丟掉沒存的輸入
        key={`${JSON.stringify(profile)}${isEditing}`}
        isEditing={isEditing}
        defaultValues={profile}
        unitSystem={profile.unitSystem}
        onSubmit={(changes) => void save(changes)}
        isSubmitting={isUpdating}
      />
      <Toast message={saveError} tone="error" onDismiss={dismissError} />
    </>
  );
}

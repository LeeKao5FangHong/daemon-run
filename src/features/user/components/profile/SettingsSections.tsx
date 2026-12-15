import { useCallback, useState } from 'react';

import { CollapsibleCard } from '@/components/CollapsibleCard';
import { ErrorState } from '@/components/ErrorState';
import { PencilIcon } from '@/components/icons/PencilIcon';
import { LoadingState } from '@/components/LoadingState';
import { Toast } from '@/components/Toast';
import { NotificationSettingsContent } from '@/features/notify';
import { useProfile } from '@/features/user/hooks/useProfile';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';
import type { UpdateProfileRequest } from '@/types/api/account';

import { AccountSettings } from './AccountSettings';
import { PersonalSettings } from './PersonalSettings';
import { ProfileForm } from './ProfileForm';

// 設定的內容：個人資料（FR-PROF-01..03）和通知設定兩個可展開的區塊。設定頁和首頁的設定視窗共用
export type SettingsSection = 'profile' | 'notify';

export function SettingsSections({ openSection }: { openSection?: SettingsSection }) {
  // 個人資料預設鎖定，按筆才能改；存好後鎖回去
  const [isEditing, setIsEditing] = useState(false);
  const [isPasswordEditing, setIsPasswordEditing] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <CollapsibleCard
        title={zhTW.user.account.title}
        isLazy
        action={
          <EditToggle
            label={zhTW.user.account.editPassword}
            isEditing={isPasswordEditing}
            onToggle={() => setIsPasswordEditing(!isPasswordEditing)}
          />
        }
      >
        <AccountSettings
          isEditing={isPasswordEditing}
          onPasswordSaved={() => setIsPasswordEditing(false)}
        />
      </CollapsibleCard>
      <CollapsibleCard
        title={zhTW.user.profile.title}
        defaultOpen={openSection === 'profile'}
        action={
          <EditToggle
            label={zhTW.user.profile.edit}
            isEditing={isEditing}
            onToggle={() => setIsEditing(!isEditing)}
          />
        }
      >
        <ProfileContent isEditing={isEditing} onSaved={() => setIsEditing(false)} />
      </CollapsibleCard>
      <CollapsibleCard title={zhTW.notify.settings} isLazy defaultOpen={openSection === 'notify'}>
        <NotificationSettingsContent />
      </CollapsibleCard>
      <CollapsibleCard title={zhTW.user.personal.title}>
        <PersonalSettings />
      </CollapsibleCard>
    </div>
  );
}

type EditToggleProps = {
  label: string;
  isEditing: boolean;
  onToggle: () => void;
};

// 區塊標題旁的筆：按下開始編輯，再按一次取消
function EditToggle({ label, isEditing, onToggle }: EditToggleProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={isEditing}
      onClick={onToggle}
      className={`focus-ring press-bounce flex size-11 cursor-pointer items-center justify-center rounded-full ${isEditing ? 'bg-primary text-surface' : ''}`}
    >
      <PencilIcon />
    </button>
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

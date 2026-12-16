import { useCallback, useState } from 'react';

import { Button } from '@/components/Button';
import { ErrorState } from '@/components/ErrorState';
import { PencilIcon } from '@/components/icons/PencilIcon';
import { LoadingState } from '@/components/LoadingState';
import { PopupDialog } from '@/components/PopupDialog';
import { Toast } from '@/components/Toast';
import { useProfile } from '@/features/user/hooks/useProfile';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { DailyGoalInput } from './DailyGoalInput';

const text = zhTW.user.goal;

// 設定目標：每日運動目標（FR-PROF-06，AC-PROF-05、06）。欄位平時鎖住，按筆開啟調整視窗，存好後欄位直接顯示新數字
export function GoalSettings() {
  const { profile, isLoading, refetch } = useProfile();
  const [isEditing, setIsEditing] = useState(false);

  if (isLoading) return <LoadingState />;
  if (!profile) return <ErrorState onRetry={() => void refetch()} />;

  const saved = profile.dailyGoalMinutes ?? null;
  return (
    <div className="flex items-center gap-3">
      <label className="flex min-w-0 flex-1 flex-col gap-1 text-small font-bold">
        {text.label}
        <input
          type="text"
          readOnly
          disabled
          value={saved === null ? text.unset : `${saved} ${text.unit}`}
          className="h-13 w-full rounded-input border-2 border-disabled-line bg-disabled px-4 text-body font-bold text-primary"
        />
      </label>
      <button
        type="button"
        aria-label={text.edit}
        onClick={() => setIsEditing(true)}
        className="focus-ring press-bounce mt-5 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full"
      >
        <PencilIcon />
      </button>
      {isEditing && <GoalDialog saved={saved} onClose={() => setIsEditing(false)} />}
    </div>
  );
}

function GoalDialog({ saved, onClose }: { saved: number | null; onClose: () => void }) {
  const { updateProfile, isUpdating } = useProfile();
  const [value, setValue] = useState(saved);
  const [saveError, setSaveError] = useState<string>();
  const dismissError = useCallback(() => setSaveError(undefined), []);

  const save = async () => {
    try {
      await updateProfile({ dailyGoalMinutes: value });
      showToast(zhTW.toast.saved);
      onClose();
    } catch {
      // 沒有重設，使用者調整的值留著（NFR-COM-08）
      setSaveError(zhTW.user.saveFailed);
    }
  };

  return (
    <PopupDialog title={text.dialogTitle} closeLabel={text.close} onClose={onClose} isFit>
      <div className="flex flex-col gap-4 px-6 pb-6">
        <DailyGoalInput value={value} onChange={setValue} disabled={isUpdating} />
        <div className="flex gap-3">
          <Button variant="white" size="dialog" onClick={onClose} disabled={isUpdating}>
            {text.cancel}
          </Button>
          <Button
            size="dialog"
            disabled={value === saved || isUpdating}
            aria-busy={isUpdating || undefined}
            onClick={() => void save()}
          >
            {text.save}
          </Button>
        </div>
      </div>
      <Toast message={saveError} tone="error" onDismiss={dismissError} />
    </PopupDialog>
  );
}

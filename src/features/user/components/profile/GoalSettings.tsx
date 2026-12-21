import { useCallback, useId, useState } from 'react';

import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { ErrorState } from '@/components/ErrorState';
import { PencilIcon } from '@/components/icons/PencilIcon';
import { SegmentedControl } from '@/components/SegmentedControl';
import { LoadingState } from '@/components/LoadingState';

import { Toast } from '@/components/Toast';
import { useProfile } from '@/features/user/hooks/useProfile';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { DailyGoalInput } from './DailyGoalInput';

const text = zhTW.user.goal;

const WEEKLY_OPTIONS = ['1', '2', '3', '4', '5', '6', '7'].map((value) => ({
  value,
  label: text.weeklyOption(Number(value)),
}));

// 設定目標：每日運動目標與每週目標（FR-PROF-06..08，AC-PROF-05..12）。欄位平時鎖住，按筆開啟調整視窗。
// 欄位顯示目前生效的值；第一次以後的修改從明天或下週一生效，生效前在欄位下方註明待生效的新值
export function GoalSettings() {
  const { profile, isLoading, refetch } = useProfile();
  const [isEditing, setIsEditing] = useState(false);
  const dailyHintId = useId();
  const weeklyHintId = useId();

  if (isLoading) return <LoadingState />;
  if (!profile) return <ErrorState onRetry={() => void refetch()} />;

  const daily = profile.dailyGoalMinutes ?? null;
  const { pendingDailyGoal, pendingWeeklyGoal, weeklyGoalCount } = profile;
  const dailyHint = pendingDailyGoal
    ? pendingDailyGoal.minutes === null
      ? text.pendingDailyCancel
      : text.pendingDaily(pendingDailyGoal.minutes)
    : undefined;
  const weeklyHint = pendingWeeklyGoal ? text.pendingWeekly(pendingWeeklyGoal.count) : undefined;
  // 調整視窗從最後一次儲存的值開始：有待生效的就用待生效的值
  const savedDaily = pendingDailyGoal ? pendingDailyGoal.minutes : daily;
  const savedWeekly = pendingWeeklyGoal?.count ?? weeklyGoalCount;

  return (
    <div className="flex flex-col gap-4">
      <GoalField
        label={text.label}
        value={daily === null ? text.unset : `${daily} ${text.unit}`}
        hint={dailyHint}
        hintId={dailyHintId}
        editLabel={text.edit}
        onEdit={() => setIsEditing(true)}
      />
      <GoalField
        label={text.weeklyLabel}
        value={text.weeklyOption(weeklyGoalCount)}
        hint={weeklyHint}
        hintId={weeklyHintId}
        editLabel={text.weeklyEdit}
        onEdit={() => setIsEditing(true)}
      />
      {isEditing && (
        <GoalDialog
          savedDaily={savedDaily}
          savedWeekly={savedWeekly}
          onClose={() => setIsEditing(false)}
        />
      )}
    </div>
  );
}

type GoalFieldProps = {
  label: string;
  value: string;
  hint?: string;
  hintId: string;
  editLabel: string;
  onEdit: () => void;
};

function GoalField({ label, value, hint, hintId, editLabel, onEdit }: GoalFieldProps) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <label className="flex flex-col gap-1 text-small font-bold">
          {label}
          <input
            type="text"
            readOnly
            disabled
            value={value}
            aria-describedby={hint ? hintId : undefined}
            className="h-13 w-full rounded-input border-2 border-disabled-line bg-disabled px-4 text-body font-bold text-primary"
          />
        </label>
        {hint && (
          <p id={hintId} className="text-small font-bold text-muted">
            {hint}
          </p>
        )}
      </div>
      <button
        type="button"
        aria-label={editLabel}
        onClick={onEdit}
        className="focus-ring press-bounce mt-5 flex size-11 shrink-0 cursor-pointer items-center justify-center self-start rounded-full"
      >
        <PencilIcon />
      </button>
    </div>
  );
}

type GoalDialogProps = {
  savedDaily: number | null;
  savedWeekly: number;
  onClose: () => void;
};

function GoalDialog({ savedDaily, savedWeekly, onClose }: GoalDialogProps) {
  const { updateProfile, isUpdating } = useProfile();
  const [daily, setDaily] = useState(savedDaily);
  const [weekly, setWeekly] = useState(savedWeekly);
  const [saveError, setSaveError] = useState<string>();
  const dismissError = useCallback(() => setSaveError(undefined), []);
  const isDailyChanged = daily !== savedDaily;
  const isWeeklyChanged = weekly !== savedWeekly;

  const save = async () => {
    try {
      // 只送有改動的欄位：沒改的目標不寫入變更紀錄
      await updateProfile({
        ...(isDailyChanged && { dailyGoalMinutes: daily }),
        ...(isWeeklyChanged && { weeklyGoalCount: weekly }),
      });
      showToast(zhTW.toast.saved);
      onClose();
    } catch {
      // 沒有重設，使用者調整的值留著（NFR-COM-08）
      setSaveError(zhTW.user.saveFailed);
    }
  };

  return (
    <BottomSheet title={text.dialogTitle} closeLabel={text.close} onCancel={onClose}>
      <div className="flex flex-col items-center gap-5 pt-3">
        <div className="w-full">
          <DailyGoalInput value={daily} onChange={setDaily} disabled={isUpdating} />
        </div>
        <div className="flex w-full flex-col gap-2">
          <p className="text-body">{text.weeklyBody}</p>
          <SegmentedControl
            label={text.weeklyLabel}
            options={WEEKLY_OPTIONS}
            value={String(weekly)}
            onChange={(value) => setWeekly(Number(value))}
            isCompact
            disabled={isUpdating}
          />
        </div>
        <Button
          size="xl"
          disabled={(!isDailyChanged && !isWeeklyChanged) || isUpdating}
          aria-busy={isUpdating || undefined}
          onClick={() => void save()}
        >
          {text.save}
        </Button>
      </div>
      <Toast message={saveError} tone="error" onDismiss={dismissError} />
    </BottomSheet>
  );
}

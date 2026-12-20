import { useCallback, useState } from 'react';

import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { ErrorState } from '@/components/ErrorState';
import { PencilIcon } from '@/components/icons/PencilIcon';
import { LoadingState } from '@/components/LoadingState';

import { Toast } from '@/components/Toast';
import { useProfile } from '@/features/user/hooks/useProfile';
import { showToast } from '@/lib/toastStore';
import { recordDailyGoalChange, useDailyGoal } from '@/features/user/dailyGoal';
import {
  setWeeklyGoal,
  useWeeklyGoal,
  WEEKLY_COUNT_MAX,
  type WeeklyGoal,
} from '@/features/user/weeklyGoal';
import { zhTW } from '@/locales/zh-TW';

import { DailyGoalInput, StepButton } from './DailyGoalInput';

const text = zhTW.user.goal;
const weekly = zhTW.user.weeklyGoal;

// 設定目標：每日運動目標（FR-PROF-06，AC-PROF-05、06）。欄位平時鎖住，按筆開啟調整視窗，存好後欄位直接顯示新數字
export function GoalSettings() {
  const { profile, isLoading, refetch } = useProfile();
  const [editing, setEditing] = useState<'daily' | 'weekly'>();
  const weeklyGoal = useWeeklyGoal(profile?.id);
  const dailyState = useDailyGoal(profile?.id, profile?.dailyGoalMinutes ?? null);
  const close = () => setEditing(undefined);

  if (isLoading) return <LoadingState />;
  if (!profile) return <ErrorState onRetry={() => void refetch()} />;

  const saved = profile.dailyGoalMinutes ?? null;
  return (
    <div data-tour="goal-settings" className="flex flex-col gap-3">
      <GoalField
        tourId="goal-daily"
        label={text.label}
        value={saved === null ? text.unset : `${saved} ${text.unit}`}
        editLabel={text.edit}
        onEdit={() => setEditing('daily')}
      />
      {dailyState.isPending && (
        <p className="text-caption text-muted">
          {text.pending(
            dailyState.minutes === null ? text.unset : `${dailyState.minutes} ${text.unit}`,
          )}
        </p>
      )}
      <GoalField
        tourId="goal-weekly"
        label={weekly.label}
        value={weeklyGoal.count === 0 ? weekly.unset : weekly.value(weeklyGoal.count)}
        editLabel={weekly.edit}
        onEdit={() => setEditing('weekly')}
      />
      {weeklyGoal.pending !== null && (
        <p className="text-caption text-muted">
          {weekly.pending(
            weeklyGoal.pending === 0 ? weekly.unset : weekly.value(weeklyGoal.pending),
            weeklyGoal.pendingFrom!,
          )}
        </p>
      )}
      {saved === null && <p className="text-caption text-muted">{weekly.needsDaily}</p>}
      {editing === 'daily' && (
        <GoalDialog
          userId={profile.id}
          saved={saved}
          isFirst={dailyState.isFirst}
          onClose={close}
        />
      )}
      {editing === 'weekly' && (
        <WeeklyGoalDialog userId={profile.id} goal={weeklyGoal} onClose={close} />
      )}
    </div>
  );
}

type GoalFieldProps = {
  tourId: string;
  label: string;
  value: string;
  editLabel: string;
  onEdit: () => void;
};

function GoalField({ tourId, label, value, editLabel, onEdit }: GoalFieldProps) {
  return (
    <div data-tour={tourId} className="flex items-center gap-3">
      <label className="flex min-w-0 flex-1 flex-col gap-1 text-small font-bold">
        {label}
        <input
          type="text"
          readOnly
          disabled
          value={value}
          className="h-13 w-full rounded-input border-2 border-disabled-line bg-disabled px-4 text-body font-bold text-primary"
        />
      </label>
      <button
        type="button"
        aria-label={editLabel}
        onClick={onEdit}
        className="focus-ring press-bounce mt-5 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full"
      >
        <PencilIcon />
      </button>
    </div>
  );
}

type WeeklyGoalDialogProps = { userId: string; goal: WeeklyGoal; onClose: () => void };

// 左右加減鈕調整 0–7 次，0 表示未設置。第一次設置本週生效（先確認），之後的修改下週生效
function WeeklyGoalDialog({ userId, goal, onClose }: WeeklyGoalDialogProps) {
  const saved = goal.pending ?? goal.count;
  const [value, setValue] = useState(saved);
  const [isConfirming, setConfirming] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const dismissError = useCallback(() => setSaveError(undefined), []);

  const save = () => {
    try {
      setWeeklyGoal(userId, value);
      showToast(zhTW.toast.saved);
      onClose();
    } catch {
      setConfirming(false);
      setSaveError(zhTW.user.saveFailed);
    }
  };

  return (
    <BottomSheet title={weekly.dialogTitle} closeLabel={weekly.close} onCancel={onClose}>
      <div className="flex flex-col items-center gap-5 pt-3">
        <p className="self-start text-small text-muted">
          {weekly.body}
          <br />
          {goal.isFirst ? weekly.firstHint : weekly.nextWeekHint}
        </p>
        <div className="flex w-full items-center justify-between gap-2">
          <StepButton
            label={weekly.decrease}
            symbol="−"
            onClick={() => setValue(value - 1)}
            disabled={value <= 0}
          />
          <output
            aria-label={weekly.label}
            className={`flex h-[4.5rem] min-w-0 items-center justify-center text-center leading-none font-bold ${value === 0 ? 'text-[2.5rem]' : 'text-[4.5rem]'}`}
          >
            {value === 0 ? weekly.unset : value}
          </output>
          <StepButton
            label={weekly.increase}
            symbol="＋"
            isLime
            onClick={() => setValue(value + 1)}
            disabled={value >= WEEKLY_COUNT_MAX}
          />
        </div>
        <span className="text-body font-bold">{weekly.unitPerWeek}</span>
        <Button
          size="xl"
          disabled={value === saved}
          onClick={goal.isFirst ? () => setConfirming(true) : save}
        >
          {weekly.save}
        </Button>
      </div>
      <Toast message={saveError} tone="error" onDismiss={dismissError} />
      {isConfirming && (
        <Dialog
          isOpen
          title={weekly.confirmTitle(value)}
          description={<p>{weekly.confirmBody}</p>}
          onClose={() => setConfirming(false)}
        >
          <Button size="dialog" variant="white" onClick={() => setConfirming(false)}>
            {weekly.cancel}
          </Button>
          <Button size="dialog" variant="primary" onClick={save}>
            {weekly.confirm}
          </Button>
        </Dialog>
      )}
    </BottomSheet>
  );
}

type GoalDialogProps = {
  userId: string;
  saved: number | null;
  isFirst: boolean;
  onClose: () => void;
};

function GoalDialog({ userId, saved, isFirst, onClose }: GoalDialogProps) {
  const { updateProfile, isUpdating } = useProfile();
  const [value, setValue] = useState(saved);
  const [saveError, setSaveError] = useState<string>();
  const dismissError = useCallback(() => setSaveError(undefined), []);

  const save = async () => {
    try {
      await updateProfile({ dailyGoalMinutes: value });
      recordDailyGoalChange(userId, saved, value);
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
        <p className="self-start text-small text-muted">
          {isFirst ? text.firstHint : text.nextDayHint}
        </p>
        <div className="w-full">
          <DailyGoalInput value={value} onChange={setValue} disabled={isUpdating} />
        </div>
        <Button
          size="xl"
          disabled={value === saved || isUpdating}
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

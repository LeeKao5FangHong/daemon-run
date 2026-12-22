import { useCallback, useEffect, useState } from 'react';

import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { ErrorState } from '@/components/ErrorState';
import { PencilIcon } from '@/components/icons/PencilIcon';
import { LoadingState } from '@/components/LoadingState';

import { Toast } from '@/components/Toast';
import { useProfile } from '@/features/user/hooks/useProfile';
import { showToast } from '@/lib/toastStore';
import { getTour, hasSeenTour, isTourAutoStartOn, setTour } from '@/lib/tourStore';
import { recordDailyGoalChange, useDailyGoal } from '@/features/user/dailyGoal';
import {
  setWeeklyGoal,
  useWeeklyGoal,
  WEEKLY_COUNT_MAX,
  type WeeklyGoal,
} from '@/features/user/weeklyGoal';
import { zhTW } from '@/locales/zh-TW';

import { DailyGoalInput, StepButton } from './DailyGoalInput';
import { GoalIntro } from './GoalIntro';

const text = zhTW.user.goal;
const weekly = zhTW.user.weeklyGoal;

// 設定目標：每日運動目標（FR-PROF-06，AC-PROF-05、06）。欄位平時鎖住，按筆開啟調整視窗，存好後欄位直接顯示新數字
export function GoalSettings() {
  const { profile, isLoading, refetch } = useProfile();
  const [editing, setEditing] = useState<'daily' | 'weekly'>();
  const weeklyGoal = useWeeklyGoal(profile?.id);
  const dailyState = useDailyGoal(profile?.id, profile?.dailyGoalMinutes ?? null);
  const close = () => setEditing(undefined);
  // 自己點進設定目標、又沒看過目標設定導覽：自動播，從第二步開始（第一步是帶你點進來的）
  const userId = profile?.id;
  useEffect(() => {
    if (userId && !hasSeenTour(userId, 'goal') && isTourAutoStartOn() && !getTour()) {
      setTour({ kind: 'goal', index: 1 });
    }
  }, [userId]);

  if (isLoading) return <LoadingState />;
  if (!profile) return <ErrorState onRetry={() => void refetch()} />;

  const saved = profile.dailyGoalMinutes ?? null;
  const goalText = (minutes: number | null) =>
    minutes === null ? text.unset : `${minutes} ${text.unit}`;
  return (
    <div data-tour="goal-settings" className="flex flex-col gap-3">
      {/* 有待生效的修改時，欄位仍顯示目前生效的舊設定，新設定寫在下方 */}
      <GoalField
        tourId="goal-daily"
        label={text.label}
        note={
          dailyState.isPending && dailyState.until
            ? text.period(toMonthDay(dailyState.until)!)
            : undefined
        }
        value={goalText(dailyState.minutes)}
        editLabel={text.edit}
        onEdit={() => setEditing('daily')}
      />
      {dailyState.isPending && (
        <p className="text-caption text-muted">
          {text.pendingPrefix}「<strong>{goalText(saved)}</strong>」
        </p>
      )}
      {/* 每日與每週之間的分隔線 */}
      <hr aria-hidden="true" className="border-t-2 border-line" />
      <GoalField
        tourId="goal-weekly"
        label={weekly.label}
        note={
          weeklyGoal.pendingFrom
            ? weekly.period(toMonthDay(dayBefore(weeklyGoal.pendingFrom))!)
            : undefined
        }
        value={weeklyGoal.count === 0 ? weekly.unset : weekly.value(weeklyGoal.count)}
        editLabel={weekly.edit}
        // 還沒設定每日目標前不能設定每週次數
        isEditDisabled={saved === null}
        onEdit={() => setEditing('weekly')}
      />
      {weeklyGoal.pending !== null && (
        <p className="text-caption text-muted">
          {weekly.pendingPrefix(weeklyGoal.pendingFrom!)}「
          <strong>
            {weeklyGoal.pending === 0 ? weekly.unset : weekly.value(weeklyGoal.pending)}
          </strong>
          」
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

// 前一天（YYYY-MM-DD）
function dayBefore(date: string) {
  return new Date(Date.parse(`${date}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
}

// YYYY-MM-DD 轉成 M/D
function toMonthDay(date: string | undefined) {
  if (!date) return undefined;
  const [, month, day] = date.split('-').map(Number);
  return `${month}/${day}`;
}

type GoalFieldProps = {
  tourId: string;
  label: string;
  // 標籤旁的淺色小字
  note?: string;
  value: string;
  editLabel: string;
  isEditDisabled?: boolean;
  onEdit: () => void;
};

function GoalField({
  tourId,
  label,
  note,
  value,
  editLabel,
  isEditDisabled = false,
  onEdit,
}: GoalFieldProps) {
  return (
    <div data-tour={tourId} className="flex items-center gap-3">
      <label className="flex min-w-0 flex-1 flex-col gap-1 text-small font-bold">
        <span className="flex flex-wrap items-baseline gap-x-2">
          {label}
          {note && <span className="text-caption font-normal text-muted/60">{note}</span>}
        </span>
        <input
          type="text"
          aria-label={label}
          readOnly
          disabled
          value={value}
          className="h-13 w-full rounded-input border-2 border-disabled-line bg-disabled px-4 text-body font-bold text-primary"
        />
      </label>
      <button
        type="button"
        aria-label={editLabel}
        disabled={isEditDisabled}
        onClick={onEdit}
        className="focus-ring press-bounce mt-5 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-40"
      >
        <PencilIcon />
      </button>
    </div>
  );
}

// 確認框內文，中間一段粗體
function ConfirmText({
  text,
}: {
  text: { before: string; bold: string; after: string; ask: string };
}) {
  return (
    <p>
      {text.before}
      <strong>{text.bold}</strong>
      {text.after}
      <br />
      {text.ask}
    </p>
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
        <GoalIntro text={weekly.intro} isFirst={goal.isFirst} />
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
        <Button size="xl" disabled={value === saved} onClick={() => setConfirming(true)}>
          {weekly.save}
        </Button>
      </div>
      <Toast message={saveError} tone="error" onDismiss={dismissError} />
      {isConfirming && (
        <Dialog
          isOpen
          title={weekly.confirmTitle(value)}
          description={
            <ConfirmText text={goal.isFirst ? weekly.confirmFirst : weekly.confirmNext} />
          }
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
  const [isConfirming, setConfirming] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const dismissError = useCallback(() => setSaveError(undefined), []);

  const save = async () => {
    setConfirming(false);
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
        <div className="w-full">
          <DailyGoalInput
            value={value}
            onChange={setValue}
            disabled={isUpdating}
            isFirst={isFirst}
          />
        </div>
        <Button
          size="xl"
          disabled={value === saved || isUpdating}
          aria-busy={isUpdating || undefined}
          onClick={() => setConfirming(true)}
        >
          {text.save}
        </Button>
      </div>
      <Toast message={saveError} tone="error" onDismiss={dismissError} />
      {isConfirming && (
        <Dialog
          isOpen
          title={text.confirmTitle(value)}
          description={<ConfirmText text={isFirst ? text.confirmFirst : text.confirmNext} />}
          onClose={() => setConfirming(false)}
        >
          <Button size="dialog" variant="white" onClick={() => setConfirming(false)}>
            {text.cancel}
          </Button>
          <Button size="dialog" variant="primary" onClick={() => void save()}>
            {text.confirm}
          </Button>
        </Dialog>
      )}
    </BottomSheet>
  );
}

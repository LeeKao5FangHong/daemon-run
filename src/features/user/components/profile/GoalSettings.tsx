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
import { zhTW } from '@/locales/zh-TW';
import type { Profile } from '@/types/api/account';

import { DailyGoalInput, StepButton } from './DailyGoalInput';
import { GoalIntro } from './GoalIntro';

const text = zhTW.user.goal;
const weekly = zhTW.user.weeklyGoal;
const WEEKLY_MIN = 1;
const WEEKLY_MAX = 7;

const dailyText = (minutes: number | null) =>
  minutes === null ? text.unset : `${minutes} ${text.unit}`;

// 前一天（YYYY-MM-DD）
function dayBefore(date: string) {
  return new Date(Date.parse(`${date}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
}

// YYYY-MM-DD 轉成 M/D
function toMonthDay(date: string) {
  const [, month, day] = date.split('-').map(Number);
  return `${month}/${day}`;
}

// 設定目標：每日運動目標與每週目標（FR-PROF-06..08）。欄位平時鎖住，按筆開啟各自的調整面板。
// 第一次設定立即生效，之後的修改每日從明天、每週從下週一起生效；生效前欄位仍顯示目前的值，新設定寫在下方
export function GoalSettings() {
  const { profile, isLoading, refetch } = useProfile();
  const [editing, setEditing] = useState<'daily' | 'weekly'>();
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

  const { dailyGoalMinutes, pendingDailyGoal, weeklyGoalCount, pendingWeeklyGoal } = profile;
  return (
    <div data-tour="goal-settings" className="flex flex-col gap-3">
      <GoalField
        id="daily-goal"
        tourId="goal-daily"
        label={text.label}
        note={
          pendingDailyGoal
            ? text.period(toMonthDay(dayBefore(pendingDailyGoal.effectiveFrom)))
            : undefined
        }
        value={dailyText(dailyGoalMinutes)}
        pending={
          pendingDailyGoal && {
            prefix: text.pendingPrefix,
            value: dailyText(pendingDailyGoal.minutes),
          }
        }
        editLabel={text.edit}
        onEdit={() => setEditing('daily')}
      />
      {/* 每日與每週之間的分隔線 */}
      <hr aria-hidden="true" className="border-t-2 border-line" />
      <GoalField
        id="weekly-goal"
        tourId="goal-weekly"
        label={weekly.label}
        note={
          pendingWeeklyGoal
            ? weekly.period(toMonthDay(dayBefore(pendingWeeklyGoal.effectiveFrom)))
            : undefined
        }
        value={weekly.value(weeklyGoalCount)}
        pending={
          pendingWeeklyGoal && {
            prefix: weekly.pendingPrefix(pendingWeeklyGoal.effectiveFrom),
            value: weekly.value(pendingWeeklyGoal.count),
          }
        }
        editLabel={weekly.edit}
        onEdit={() => setEditing('weekly')}
      />
      {editing === 'daily' && <GoalDialog profile={profile} onClose={close} />}
      {editing === 'weekly' && <WeeklyGoalDialog profile={profile} onClose={close} />}
    </div>
  );
}

type GoalFieldProps = {
  id: string;
  tourId: string;
  label: string;
  // 標籤旁的淺色小字：目前的設定用到哪天
  note?: string;
  value: string;
  // 還沒生效的新設定
  pending?: { prefix: string; value: string } | null;
  editLabel: string;
  onEdit: () => void;
};

function GoalField({ id, tourId, label, note, value, pending, editLabel, onEdit }: GoalFieldProps) {
  const pendingId = `${id}-pending`;
  return (
    <>
      <div data-tour={tourId} className="flex items-center gap-3">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-small font-bold">
          <span className="flex flex-wrap items-baseline gap-x-2">
            {label}
            {note && <span className="text-caption font-normal text-muted/60">{note}</span>}
          </span>
          <input
            type="text"
            aria-label={label}
            aria-describedby={pending ? pendingId : undefined}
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
      {pending && (
        <p id={pendingId} className="text-caption text-muted">
          {pending.prefix}「<strong>{pending.value}</strong>」
        </p>
      )}
    </>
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

type GoalDialogProps = { profile: Profile; onClose: () => void };

// 儲存目標：先確認，存好後關閉；失敗時留在面板、保留調整的值（NFR-COM-08）
function useGoalSave(onClose: () => void) {
  const { updateProfile, isUpdating } = useProfile();
  const [isConfirming, setConfirming] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const dismissError = useCallback(() => setSaveError(undefined), []);
  const save = async (changes: Parameters<typeof updateProfile>[0]) => {
    setConfirming(false);
    try {
      await updateProfile(changes);
      showToast(zhTW.toast.saved);
      onClose();
    } catch {
      setSaveError(zhTW.user.saveFailed);
    }
  };
  return { isUpdating, isConfirming, setConfirming, saveError, dismissError, save };
}

function GoalDialog({ profile, onClose }: GoalDialogProps) {
  // 面板從最後一次儲存的值開始：有待生效的修改時是那個新值
  const saved = profile.pendingDailyGoal
    ? profile.pendingDailyGoal.minutes
    : profile.dailyGoalMinutes;
  const isFirst = profile.isFirstDailyGoal;
  const [value, setValue] = useState(saved);
  const { isUpdating, isConfirming, setConfirming, saveError, dismissError, save } =
    useGoalSave(onClose);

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
          <Button
            size="dialog"
            variant="primary"
            onClick={() => void save({ dailyGoalMinutes: value })}
          >
            {text.confirm}
          </Button>
        </Dialog>
      )}
    </BottomSheet>
  );
}

// 每週目標 1–7 天（FR-PROF-07），左右加減鈕調整
function WeeklyGoalDialog({ profile, onClose }: GoalDialogProps) {
  const saved = profile.pendingWeeklyGoal?.count ?? profile.weeklyGoalCount;
  const isFirst = profile.isFirstWeeklyGoal;
  const [value, setValue] = useState(saved);
  const { isUpdating, isConfirming, setConfirming, saveError, dismissError, save } =
    useGoalSave(onClose);

  return (
    <BottomSheet title={weekly.dialogTitle} closeLabel={weekly.close} onCancel={onClose}>
      <div className="flex flex-col items-center gap-5 pt-3">
        <GoalIntro text={weekly.intro} isFirst={isFirst} />
        <div className="flex w-full items-center justify-between gap-2">
          <StepButton
            label={weekly.decrease}
            symbol="−"
            onClick={() => setValue(value - 1)}
            disabled={isUpdating || value <= WEEKLY_MIN}
          />
          <output
            aria-label={weekly.label}
            className="flex h-[4.5rem] min-w-0 items-center justify-center text-center text-[4.5rem] leading-none font-bold"
          >
            {value}
          </output>
          <StepButton
            label={weekly.increase}
            symbol="＋"
            isLime
            onClick={() => setValue(value + 1)}
            disabled={isUpdating || value >= WEEKLY_MAX}
          />
        </div>
        <span className="text-body font-bold">{weekly.unitPerWeek}</span>
        <Button
          size="xl"
          disabled={value === saved || isUpdating}
          aria-busy={isUpdating || undefined}
          onClick={() => setConfirming(true)}
        >
          {weekly.save}
        </Button>
      </div>
      <Toast message={saveError} tone="error" onDismiss={dismissError} />
      {isConfirming && (
        <Dialog
          isOpen
          title={weekly.confirmTitle(value)}
          description={<ConfirmText text={isFirst ? weekly.confirmFirst : weekly.confirmNext} />}
          onClose={() => setConfirming(false)}
        >
          <Button size="dialog" variant="white" onClick={() => setConfirming(false)}>
            {weekly.cancel}
          </Button>
          <Button
            size="dialog"
            variant="primary"
            onClick={() => void save({ weeklyGoalCount: value })}
          >
            {weekly.confirm}
          </Button>
        </Dialog>
      )}
    </BottomSheet>
  );
}

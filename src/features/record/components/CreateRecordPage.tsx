import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { z } from 'zod';

import { ApiError } from '@/lib/apiError';
import { HeaderScenery } from '@/components/HeaderScenery';
import { PageTitleRow } from '@/components/PageTitleRow';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { resolveTagIds, useCreateActivity, type NewActivity } from '@/features/history';
import { useGoBack } from '@/hooks/useGoBack';
import { setLeaveGuard } from '@/lib/leaveGuard';
import { preloadSfx } from '@/lib/sfxPlayer';
import { floorToMinute } from '@/lib/taipeiTime';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';
import { brokenRecordSchema, previousRecordsSchema } from '@/types/api/activities';
import { coinRewardSchema } from '@/types/api/character';
import { activityTypeSchema } from '@/types/enums';

import { discardDraft, isPermanentUploadError, uploadDraft } from '../recordingDraft';
import { timedRecordSchema } from '../timedRecord';
import { coinRewardToast } from './CoinRewardSummary';
import { CreatedResult } from './CreatedResult';
import { LeaveDialog } from './LeaveDialog';
import { RecordFormCard } from './RecordFormCard';
import { WorkoutResult } from './WorkoutResult';

// 計時頁帶來的內容換成表單的預填值；時長無條件捨去到整分鐘。沒有或格式不對就回 undefined
function toInitial(state: unknown) {
  const parsed = timedRecordSchema.safeParse(state);
  if (!parsed.success) return undefined;
  const { activityType, durationSec } = parsed.data;
  const startedAt = floorToMinute(parsed.data.startedAt);
  const { gps } = parsed.data;
  return {
    type: activityType,
    startedAt,
    endedAt: gps ? floorToMinute(gps.endedAt) : startedAt + floorToMinute(durationSec * 1000),
    // 上傳的是暫存的原始開始時間；表單的開始時間已捨去到整分鐘，結算頁要用原始的才對得上已存的紀錄
    measured: gps && { ...gps, durationSec, startedAt: parsed.data.startedAt },
  };
}

// 建立 GPS 紀錄＝把手機暫存的軌跡連同表單內容上傳
const uploadRecording = (draftId: string) => async (input: NewActivity) =>
  uploadDraft(draftId, {
    title: input.title,
    note: input.note,
    mood: input.mood,
    tagIds: await resolveTagIds(input.tagNames),
  });

// 建立完成後記在路由 state 的內容
const createdSchema = z.object({
  createdId: z.string(),
  badgeIds: z.array(z.string()).optional(),
  brokenRecords: z.array(brokenRecordSchema).optional(),
  previousRecords: previousRecordsSchema.optional(),
  coins: coinRewardSchema.optional(),
});

// GPS 紀錄上傳成功後的結果：直接用量到的數字和伺服器回傳的熱量顯示結算頁
const gpsResultSchema = z.object({
  gpsResult: z.object({
    activityType: activityTypeSchema,
    startedAt: z.number(),
    endedAt: z.number(),
    durationSec: z.number(),
    distanceM: z.number(),
    kcal: z.number().nullable(),
    earnedBadgeIds: z.array(z.string()),
    brokenRecords: z.array(brokenRecordSchema).optional(),
    previousRecords: previousRecordsSchema.optional(),
    coins: coinRewardSchema.optional(),
  }),
});

// 建立紀錄頁（由「紀錄列表 > 建立」進入），外觀依 Penpot：手機為早晨漸層與山。
// 頁首由本頁自己畫（AppShell 的 hasPageHeader），只有下面的內容捲動
export function CreateRecordPage() {
  const { state } = useLocation();
  // 建立完成的編號記在路由 state，重新整理不會又出現表單而重複建立
  const created = createdSchema.safeParse(state).data;
  const gpsResult = gpsResultSchema.safeParse(state).data?.gpsResult;
  if (gpsResult) return <WorkoutResult {...gpsResult} />;
  return created ? (
    <CreatedResult
      id={created.createdId}
      badgeIds={created.badgeIds}
      brokenRecords={created.brokenRecords}
      previousRecords={created.previousRecords}
      coins={created.coins}
    />
  ) : (
    <CreateRecordForm />
  );
}

function CreateRecordForm() {
  // 徽章音效較大，先載入，結果畫面才能準時播放
  useEffect(() => preloadSfx(['badge']), []);
  const goBackToPrevious = useGoBack('/history');
  const navigate = useNavigate();
  const { state } = useLocation();
  const [initial] = useState(() => toInitial(state));
  // 從計時頁來的：取消回選擇運動、儲存後接完成冒險畫面（計時頁已從瀏覽紀錄換掉）
  const goBack = initial
    ? () => void navigate('/workout/select', { replace: true })
    : goBackToPrevious;
  const measured = initial?.measured;
  const create = useCreateActivity(measured ? uploadRecording(measured.draftId) : undefined);
  // GPS 紀錄按取消或上一頁：軌跡只在手機上，確認後才丟掉
  const [isGivingUp, setGivingUp] = useState(false);
  // 手動建立：已有輸入的內容，返回或取消前先詢問
  const [isDirty, setDirty] = useState(false);
  const [isLeaving, setLeaving] = useState(false);
  const leave = measured ? () => setGivingUp(true) : isDirty ? () => setLeaving(true) : goBack;
  // 桌機版面板點背景或按 Esc 關閉時也要先詢問
  useEffect(() => {
    if (measured || !isDirty) return undefined;
    return setLeaveGuard(() => {
      setLeaving(true);
      return true;
    });
  }, [measured, isDirty]);
  const giveUp = async () => {
    if (!measured) return;
    await discardDraft(measured.draftId);
    goHome();
  };
  // 帶 'discarded' 代表這筆已處理完
  const goHome = () => void navigate('/', { replace: true, state: 'discarded' });

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div aria-hidden="true" className="absolute inset-0 overflow-hidden bg-sky-morning lg:hidden">
        <HeaderScenery />
      </div>
      <header data-tour="record-header" className="relative mx-auto w-full max-w-240 shrink-0 px-6">
        <PageTitleRow
          title={zhTW.record.createTitle}
          onBack={leave}
          // 手機版高度和運動紀錄列表一樣，返回鈕與標題位置才對得上
          // 寬版和紀錄詳情一樣用分隔線，不用卡片框
          className="max-lg:h-18 wide:border-b-2 wide:border-primary/30"
        />
      </header>
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex w-full max-w-100 flex-col gap-4 px-3.5 pt-2 pb-16 md:max-w-240 md:px-6">
          <RecordFormCard
            initial={initial}
            measured={measured}
            onCancel={leave}
            onDirtyChange={setDirty}
            onDismissError={create.reset}
            isSaving={create.isPending}
            hasError={create.isError}
            errorCode={create.error instanceof ApiError ? create.error.code : undefined}
            onSubmit={(activity) =>
              create.mutate(activity, {
                onSuccess: ({
                  activityId,
                  kcal,
                  badges,
                  brokenRecords,
                  previousRecords,
                  coins,
                }) => {
                  // 沒有結算頁（從紀錄列表新增、匯入）：荷包蛋接在建立成功的提示後面（FR-COIN-07）
                  const coinText = initial ? null : coinRewardToast(coins);
                  showToast(coinText ? `${zhTW.toast.created}，${coinText}` : zhTW.toast.created);
                  if (!initial) return goBack();
                  const badgeIds = badges
                    .filter((badge) => badge.action === 'grant')
                    .map((badge) => badge.badgeId);
                  void navigate('.', {
                    replace: true,
                    state: measured
                      ? {
                          gpsResult: {
                            activityType: initial.type,
                            startedAt: measured.startedAt,
                            endedAt: measured.endedAt,
                            durationSec: measured.durationSec,
                            distanceM: measured.distanceM,
                            kcal,
                            earnedBadgeIds: badgeIds,
                            brokenRecords,
                            previousRecords,
                            coins,
                          },
                        }
                      : { createdId: activityId, badgeIds, brokenRecords, previousRecords, coins },
                  });
                },
                onError: (error) => {
                  // 重送也不會成功（或已在別處上傳完）：丟掉暫存回首頁
                  if (!measured || !isPermanentUploadError(error)) return;
                  showToast(
                    error.code === 'duration_too_short'
                      ? zhTW.workout.autoDiscarded
                      : zhTW.workout.uploadRejected,
                  );
                  void giveUp();
                },
              })
            }
          />
        </div>
      </div>
      <LeaveDialog
        isOpen={isLeaving}
        title={zhTW.record.leaveTitle}
        text={zhTW.record.leaveText}
        onLeave={goBack}
        onStay={() => setLeaving(false)}
      />
      <Dialog
        isOpen={isGivingUp}
        tone="delete"
        title={zhTW.workout.giveUpTitle}
        description={zhTW.workout.giveUpText}
        onClose={() => setGivingUp(false)}
      >
        <Button size="dialog" variant="white" onClick={() => setGivingUp(false)}>
          {zhTW.workout.cancel}
        </Button>
        <Button size="dialog" variant="danger" onClick={() => void giveUp()}>
          {zhTW.workout.giveUp}
        </Button>
      </Dialog>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useBlocker, useLocation, useParams, useNavigate } from 'react-router';
import { z } from 'zod';

import { MascotMotion } from '@/components/MascotMotion';
import { HeaderScenery } from '@/components/HeaderScenery';
import { IconButton } from '@/components/IconButton';
import { BackIcon } from '@/components/icons/BackIcon';
import { ChevronRightIcon } from '@/components/icons/ChevronRightIcon';
import { PlayIcon } from '@/components/icons/PlayIcon';
import { useAuth } from '@/features/user';
import { useBgm } from '@/hooks/useBgm';
import { useGoBack } from '@/hooks/useGoBack';
import { addBackHandler, minimizeApp } from '@/lib/backHandlers';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { isOtherAudioPlaying } from '@/lib/otherAudio';
import { isNativeApp } from '@/lib/platform';
import { preloadSfx } from '@/lib/sfxPlayer';
import { showToast } from '@/lib/toastStore';
import { isGpsOff as isGpsDisabled } from '@/lib/gps';
import { zhTW } from '@/locales/zh-TW';
import type { ActivityType } from '@/types/activity';
import { brokenRecordSchema } from '@/types/api/activities';
import { coinRewardSchema } from '@/types/api/character';
import { activityTypeSchema, type EndReason } from '@/types/enums';

import { dayPeriod, type DayPeriod } from '../dayPeriod';
import { getLocationSource } from '../geo/getLocationSource';
import { gpsStateSchema } from '../gpsState';
import { useGeoTracker } from '../hooks/useGeoTracker';
import { useRecordingDraft } from '../hooks/useRecordingDraft';
import { useRecordTimer } from '../hooks/useRecordTimer';
import { isWakeLockSupported, useWakeLock } from '../hooks/useWakeLock';
import { useWorkoutNotification } from '../hooks/useWorkoutNotification';
import { checkLimits, POOR_ACCURACY_M } from '../liveTrack';
import {
  createDraft,
  newDraftMeta,
  discardDraft,
  discardRecordingDrafts,
  endMeta,
  isPermanentUploadError,
  movingMsOf,
  uploadDraft,
} from '../recordingDraft';
import { testLead } from '../testTrack';
import { recordingStore } from '../store';
import { timedRecordSchema, type TimedRecord } from '../timedRecord';
import type { RecordingMeta, StoredRecording } from '../types';
import { EndDialogs, type EndStep } from './EndDialogs';
import { GpsNotice } from './GpsNotice';
import { GpsUploadPanel } from './GpsUploadPanel';
import { IdlePrompt } from './IdlePrompt';
import { LiveStatsPanel } from './LiveStatsPanel';
import { PeriodScenery } from './PeriodScenery';
import { RecordControls } from './RecordControls';
import { WorkoutResult } from './WorkoutResult';

// 角色下方留白。手機、平板版的步道高度跟著寬度縮放（LandscapeScenery 的版面寬 × 0.1818 + 50px），
// 用同一個寬度換算，腳才會一直踩在步道上
const MASCOT_GAP = 'mb-[calc(min(100vw,30rem+(100vw-30rem)*0.882)*0.1818-14px)] lg:mb-[68px]';

function formatElapsed(totalSec: number): string {
  return [Math.floor(totalSec / 3600), Math.floor(totalSec / 60) % 60, totalSec % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}

// 確認捨棄未滿 10 分鐘的紀錄時，回首頁帶的標記
const DISCARDED = 'discarded';

// 計時中離開一律先確認（站內換頁用 useBlocker；重新整理、關分頁用 beforeunload）
function useLeaveWarning(isActive: boolean, abandon: () => Promise<void>) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isActive &&
      currentLocation.pathname !== nextLocation.pathname &&
      // 結束後帶著時間去建立紀錄、確認捨棄後回首頁，都不算中途離開
      !timedRecordSchema.safeParse(nextLocation.state).success &&
      nextLocation.state !== DISCARDED,
  );

  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (!window.confirm(zhTW.workout.leaveConfirm)) return blocker.reset();
    // 確認離開就是放棄這次紀錄，手機暫存一起刪掉，之後才不會又被恢復回來
    void abandon().finally(() => blocker.proceed());
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- 只在被攔下時問一次
  }, [blocker]);

  useEffect(() => {
    if (!isActive) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isActive]);
}

// 測試用的時段切換（所有環境都顯示，暫定）；null 是照目前時間
const TEST_PERIODS = [null, 'day', 'dusk', 'night'] as const;
const TEST_PERIOD_LABELS = { auto: '自動', day: '白天', dusk: '傍晚', night: '晚上' };
const TEST_BUTTON =
  'focus-ring press-bounce absolute bottom-3 z-30 h-11 cursor-pointer rounded-full border-2 border-primary bg-surface px-4 text-body font-bold text-primary';

// 移動時間滿這麼久才顯示配速或速度（暫定）
const MIN_SPEED_SEC = 10;
// 未滿這個時間不結算
const MIN_SETTLE_SEC = 600;
// 這麼久沒收到定位點就提示訊號中斷（FR-REC-11；後端另以軌跡判斷 signal_lost）
const SIGNAL_LOST_MS = 30_000;

// 運動代表色，和選擇運動頁的按鈕一致
const ACTIVITY_COLOR: Record<ActivityType, string> = {
  walk: 'bg-activity-walk',
  run: 'bg-activity-run',
  ride: 'bg-activity-ride',
};

type LiveSessionProps = {
  activityType: ActivityType;
  // 從手機暫存恢復的 GPS 紀錄（NFR-REC-04）
  restored?: StoredRecording;
};

function LiveSession({ activityType, restored }: LiveSessionProps) {
  const goBack = useGoBack('/workout/select');
  const navigate = useNavigate();
  // 徽章音效較大，先載入，結果畫面才能準時播放
  useEffect(() => preloadSfx(['badge']), []);
  const recordTimer = useRecordTimer();
  const { status, elapsedSec, startedAt, start, pause, resume, addTime } = recordTimer;
  const isStarted = startedAt !== null;
  // 開始前：ready 準備 → countdown 倒數。定位在進到這頁之前就做完了（GpsGatePage）
  const [step, setStep] = useState<'ready' | 'countdown'>('ready');
  // 定位畫面的結果決定提示內容；只計時不顯示距離等數據
  const { state: entryState } = useLocation();
  const [gps] = useState(() =>
    // 設定裡關掉 GPS 時，直接進這一頁也只計時；進行中的紀錄不受影響
    restored ? 'stable' : isGpsDisabled() ? 'off' : gpsStateSchema.safeParse(entryState).data?.gps,
  );
  const isGpsOff = gps === 'off';
  // 倒數中的數字：3、2、1，0 是 START
  const [countdown, setCountdown] = useState(3);
  const [endStep, setEndStep] = useState<EndStep | null>(null);
  // 結算結果另外記在這一頁的瀏覽紀錄：去看徽章再返回時，回到同一張結算頁
  const [result, setResult] = useState<WorkoutOutcome | null>(
    () => outcomeSchema.safeParse(entryState).data?.result ?? null,
  );
  useEffect(() => {
    if (!result || outcomeSchema.safeParse(entryState).success) return;
    void navigate('.', { replace: true, state: { ...(entryState as object | null), result } });
  }, [result, entryState, navigate]);
  // GPS 紀錄結束後的上傳狀態
  const [upload, setUpload] = useState<'uploading' | 'failed' | null>(null);
  // 從倒數到結算前螢幕保持常亮（暫停中也是）。App 鎖定螢幕也會繼續紀錄，不必常亮（#238 FR-REC-09 在 App 不適用）
  useWakeLock((isStarted || step === 'countdown') && !result && !isNativeApp());
  const [currentPeriod, setPeriod] = useState(() => dayPeriod(Date.now()));
  const [testPeriod, setTestPeriod] = useState<DayPeriod | null>(null);
  const period = testPeriod ?? currentPeriod;
  const isPaused = status === 'paused';

  // ---- GPS 即時紀錄（#82）：定位、手機暫存、閒置與上限、上傳 ----
  const isGps = !isGpsOff;
  const { search } = useLocation();
  // App 鎖螢幕後繼續定位（#241）
  const [source] = useState(() => getLocationSource(search, { keepInBackground: true }));
  const [meta, setMeta] = useState<RecordingMeta | null>(restored?.meta ?? null);
  const [isEnding, setEnding] = useState(false);
  // App：按下開始時其他 App 正在播音樂或 Podcast，這次紀錄就不播運動音樂，不打斷使用者的音樂（FR-SND-03）
  const [isOtherAudio, setOtherAudio] = useState(false);
  const checkOtherAudio = useCallback(() => void isOtherAudioPlaying().then(setOtherAudio), []);
  // 恢復的紀錄沒有倒數，進入時檢查
  useEffect(() => {
    if (restored) checkOtherAudio();
  }, [restored, checkOtherAudio]);
  // 計時中播放運動音樂，GPS 與只計時都一樣；倒數、上傳與結果畫面沒有（FR-SND-03）
  useBgm(isStarted && !result && !upload && !isEnding && !isOtherAudio ? 'workout' : null, {
    isPaused,
  });
  const userId = useAuth().user?.id ?? null;
  const geo = useGeoTracker({
    source,
    isActive: isGps && isStarted && !isEnding,
    isPaused,
    initialPoints: restored?.points,
  });
  const { track } = geo;
  // 暫存的 meta 跟著計時器的暫停時段
  const liveMeta = useMemo(
    () => (meta ? { ...meta, pauses: recordTimer.pauses, pausedAt: recordTimer.pausedAt } : null),
    [meta, recordTimer.pauses, recordTimer.pausedAt],
  );
  const draft = useRecordingDraft({
    meta: isEnding ? null : liveMeta,
    points: track.points,
    savedCount: restored?.points.length,
  });
  const [isIdleAsking, setIdleAsking] = useState(false);
  // 每段閒置只問一次
  const askedIdleSince = useRef<number | null>(null);

  // 恢復暫存的紀錄：沿用開始時間與暫停，跳過準備與倒數
  useEffect(() => {
    if (restored) recordTimer.restore(restored.meta);
    // 只在進入頁面時恢復一次
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- recordTimer 每次 render 都是新物件
  }, [restored]);

  // 開始計時就建立暫存（id 在這時產生，FR-REC-21）。還在建立時按結束，等同一個建立結果，不另建一筆
  const creating = useRef<Promise<RecordingMeta | null> | null>(null);
  const ensureMeta = useCallback((): Promise<RecordingMeta | null> => {
    if (creating.current) return creating.current;
    if (startedAt === null || userId === null) return Promise.resolve(null);
    const pending = createDraft(activityType, startedAt, userId).then(
      (created) => {
        setMeta(created);
        return created;
      },
      () => {
        // 記憶體版也寫不進去時，下次再試
        creating.current = null;
        return null;
      },
    );
    creating.current = pending;
    return pending;
  }, [activityType, startedAt, userId]);
  useEffect(() => {
    if (!isGps || meta || creating.current) return;
    void ensureMeta();
  }, [isGps, meta, ensureMeta]);

  // 中途離開：和放棄一樣刪掉暫存。已經在結算（要上傳）的紀錄不動
  const abandon = async () => {
    if (isEnding) return;
    setEnding(true);
    await creating.current;
    // 等排隊中的寫入完成再刪，才不會刪完又被寫回去
    await draft.flush();
    if (userId !== null) await discardRecordingDrafts(userId);
  };
  useLeaveWarning(isStarted && !result && !upload, abandon);

  // App：暫停、繼續時輕震一下；Android 常駐通知上的按鈕也走這裡
  const pauseRecording = () => {
    tapFeedback();
    pause();
  };
  const resumeRecording = () => {
    tapFeedback();
    resume();
  };

  // 暫停與繼續時立刻存一次
  useEffect(() => {
    if (liveMeta) void draft.flush();
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- 只在暫停狀態改變時存
  }, [isPaused]);

  const lastPoint = track.points.at(-1);
  const isSignalLost =
    geo.error !== null ||
    // 還沒收到定位點時從開始計時算起
    recordTimer.now - (geo.lastFixAt ?? startedAt ?? recordTimer.now) >= SIGNAL_LOST_MS ||
    (lastPoint?.hAccM ?? 0) > POOR_ACCURACY_M;
  const notice = isGpsOff ? 'off' : isSignalLost ? 'lost' : 'active';
  // 配速用定位點的時間 t 計算（扣掉暫停），GPX 加速重播時也正確；實機上 t 與現在時間相同
  const pausedMs = recordTimer.pauses.reduce((sum, item) => sum + item.to - item.from, 0);
  const trackMovingSec =
    lastPoint && startedAt !== null ? (lastPoint.t - startedAt - pausedMs) / 1000 : 0;
  // 剛開始時間只有一兩秒，定位點飄幾公尺就會換算成誇張的速度，累積夠久才顯示
  const avgSpeedMps =
    track.distanceM > 0 && trackMovingSec >= MIN_SPEED_SEC
      ? track.distanceM / trackMovingSec
      : null;

  // Android 常駐通知：運動方式、時間、距離與暫停／繼續按鈕（#238「鎖定畫面狀態」）。
  // 背景定位的前景服務只在 GPS 紀錄中執行，只計時沒有通知
  useWorkoutNotification({
    isActive: isGps && isStarted && !isEnding && !result && !upload,
    activityType,
    isPaused,
    distanceM: track.points.length > 0 ? track.distanceM : null,
    getElapsedMs: () =>
      startedAt === null ? 0 : (recordTimer.pausedAt ?? Date.now()) - startedAt - pausedMs,
    onPause: pauseRecording,
    onResume: resumeRecording,
  });

  // 結束 GPS 紀錄：存好暫存後上傳；伺服器回傳成功才刪除（FR-REC-16、NFR-REC-04）
  const endGps = async (endReason: EndReason, endedAt: number) => {
    if (isEnding || startedAt === null) return;
    setEnding(true);
    setEndStep(null);
    setIdleAsking(false);
    // 暫存還沒建立好（或拿不到使用者）時不擋結束：等建立完成，或直接改到建立紀錄頁
    const base = liveMeta ?? (await ensureMeta());
    const timing = { pauses: recordTimer.pauses, pausedAt: recordTimer.pausedAt };
    const ended = endMeta(
      { ...(base ?? newDraftMeta(activityType, startedAt, '')), ...timing },
      endedAt,
      endReason,
    );
    if (base) await draft.flush(ended);
    // 一直沒收到定位，或沒有暫存可上傳：改到建立紀錄頁補距離，和只計時一樣
    if (!base || track.points.length < 2) {
      if (base) await discardDraft(ended.id);
      const state: TimedRecord = {
        activityType,
        startedAt,
        durationSec: Math.floor(movingMsOf(ended) / 1000),
      };
      void navigate('/record/new', { replace: true, state });
      return;
    }
    // 閒置自動結束後未滿 10 分鐘：伺服器也不會收，直接捨棄
    if (movingMsOf(ended) < MIN_SETTLE_SEC * 1000) {
      await discardDraft(ended.id);
      showToast(zhTW.workout.autoDiscarded);
      void navigate('/', { replace: true, state: DISCARDED });
      return;
    }
    // 使用者自己結束：到建立紀錄頁確認、補標題與心情，按建立才上傳。
    // 閒置或到上限自動結束時沒有人在操作，照舊直接上傳
    if (endReason === 'manual') {
      const state: TimedRecord = {
        activityType,
        // 用上傳的那份開始時間，結算頁才能和已存的紀錄對上
        startedAt: ended.startedAt,
        durationSec: Math.floor(movingMsOf(ended) / 1000),
        gps: {
          draftId: ended.id,
          endedAt,
          distanceM: track.distanceM,
          ascentM: track.ascentM,
        },
      };
      void navigate('/record/new', { replace: true, state });
      return;
    }
    setMeta(ended);
    await sendUpload(ended);
  };

  const sendUpload = async (ended: RecordingMeta) => {
    setUpload('uploading');
    try {
      const created = await uploadDraft(ended.id);
      setUpload(null);
      setResult({
        startedAt: ended.startedAt,
        endedAt: ended.endedAt ?? Date.now(),
        durationSec: Math.floor(movingMsOf(ended) / 1000),
        distanceM: track.distanceM,
        kcal: created.kcal,
        earnedBadgeIds: created.badges
          .filter((badge) => badge.action === 'grant')
          .map((badge) => badge.badgeId),
        brokenRecords: created.brokenRecords,
        coins: created.coins,
      });
      successFeedback();
    } catch (error) {
      if (isPermanentUploadError(error)) {
        await discardDraft(ended.id);
        showToast(
          error.code === 'duration_too_short'
            ? zhTW.workout.autoDiscarded
            : zhTW.workout.uploadRejected,
        );
        void navigate('/', { replace: true, state: DISCARDED });
        return;
      }
      setUpload('failed');
    }
  };

  // 閒置與 12 小時上限以定位點的時間 t 判斷；收不到定位時以現在時間補上（FR-REC-10、19、22）
  // 暫停中不判斷閒置，但 12 小時上限照樣檢查
  useEffect(() => {
    if (!isGps || !liveMeta || isEnding) return;
    const nowT = Math.max(lastPoint?.t ?? 0, recordTimer.now);
    const limit = checkLimits(track, liveMeta.startedAt, nowT);
    if (limit === null || (isPaused && limit.kind !== 'max_duration')) return;
    if (limit.kind === 'ask') {
      if (askedIdleSince.current !== track.idleSince) {
        askedIdleSince.current = track.idleSince;
        setIdleAsking(true);
      }
      return;
    }
    // oxlint-disable-next-line react/set-state-in-effect -- 自動結束由時間與定位點觸發，沒有對應的使用者操作
    void endGps(limit.kind, limit.endedAt);
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- endGps 每次 render 重建
  }, [isGps, liveMeta, isEnding, isPaused, track, recordTimer.now]);
  // 開始前休息、暫停時喘氣；這兩種狀況花叢都停住
  const mascotState = !isStarted ? 'rest' : isPaused ? 'pant' : 'move';
  const isNight = period === 'night';

  // 頁面開著跨過時段時換背景
  useEffect(() => {
    const timer = setInterval(() => {
      const next = dayPeriod(Date.now());
      if (next !== currentPeriod) setPeriod(next);
    }, 30_000);
    return () => clearInterval(timer);
  }, [currentPeriod]);

  // 每格停 1 秒；START 淡出後才開始計時
  const isCounting = step === 'countdown' && !isStarted;
  useEffect(() => {
    if (!isCounting) return;
    const timer = setTimeout(() => {
      if (countdown > 0) setCountdown(countdown - 1);
      else start();
    }, 1000);
    return () => clearTimeout(timer);
  }, [isCounting, countdown, start]);
  // App：倒數每一秒輕震，START 震重一點
  useEffect(() => {
    if (isCounting) tapFeedback(countdown === 0 ? 'medium' : 'light');
  }, [isCounting, countdown]);

  // Android 返回鍵：倒數中取消倒數；紀錄中退到背景繼續紀錄，不離開這一頁（#238「Android 返回鍵」）
  const isRecording = isStarted && !result && !upload;
  useEffect(() => {
    if (isCounting)
      return addBackHandler(() => {
        setStep('ready');
        return true;
      });
    if (isRecording)
      return addBackHandler(() => {
        minimizeApp();
        return true;
      });
    return undefined;
  }, [isCounting, isRecording]);

  const showResult = () => {
    setEndStep(null);
    if (startedAt === null) return;
    setResult({ startedAt, endedAt: Date.now(), durationSec: elapsedSec });
    successFeedback();
  };

  // 放棄的紀錄只刪手機暫存，不呼叫後端，直接回首頁（AC-REC-07、FR-REC-20）
  const giveUp = async () => {
    setEnding(true);
    if (meta) await discardDraft(meta.id);
    if (userId !== null) await discardRecordingDrafts(userId);
    void navigate('/', { replace: true, state: DISCARDED });
  };

  // 只計時與訊號穩定：結算時帶著類型與起訖時間到建立紀錄頁（距離目前沒有定位資料，由使用者補），
  // 建立後那裡接完成冒險畫面。訊號不穩的路徑直接看結算頁
  const settle = () => {
    if (isGps) return void endGps('manual', Date.now());
    if (startedAt === null) return showResult();
    const state: TimedRecord = { activityType, startedAt, durationSec: elapsedSec };
    void navigate('/record/new', { replace: true, state });
  };

  if (result) {
    return <WorkoutResult activityType={activityType} {...result} />;
  }

  if (upload && meta) {
    return (
      <GpsUploadPanel
        status={upload}
        onRetry={() => void sendUpload(meta)}
        onHome={() => void navigate('/', { replace: true, state: DISCARDED })}
      />
    );
  }

  // 倒數時不顯示角色、返回與選單
  const isGate = !isStarted && step === 'countdown';
  const textTone = isNight ? 'text-surface' : 'text-primary';

  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col"
      data-period={period}
      data-gate={isGate || undefined}
    >
      <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
        <PeriodScenery
          period={period}
          activityType={activityType}
          isBushStill={mascotState !== 'move'}
          isPageBackground
        />
        <div className="[&_[data-testid=mountain]]:hidden">
          <HeaderScenery />
        </div>
      </div>
      {/* 角色固定站在地板上（定位與倒數畫面沒有角色）：不跟著內容捲動，視窗再窄再矮位置都一樣 */}
      {!isGate && (
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-12 flex justify-center ${MASCOT_GAP}`}
        >
          <MascotMotion type={activityType} state={mascotState} className="h-35 w-full max-w-88" />
        </div>
      )}
      {/* 手機與平板的返回鈕，位置和右上角的選單鈕同一列；電腦版由頁首提供。倒數時不顯示 */}
      {!isGate && (
        <div className="absolute top-0 left-4 z-30 flex h-18 items-center lg:hidden">
          <IconButton aria-label={zhTW.nav.back} onClick={goBack}>
            <BackIcon />
          </IconButton>
        </div>
      )}
      {/* 開始前在畫面上方中央標出運動方式（Penpot 34–36）；開始後改看大標題 */}
      {!isStarted && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex h-18 items-center justify-center">
          <p
            className={`flex h-9 min-w-32 items-center justify-center rounded-full border-2 border-primary px-6 text-button font-bold text-primary ${ACTIVITY_COLOR[activityType]}`}
          >
            {zhTW.activityType[activityType]}
          </p>
        </div>
      )}
      {!isGate && (
        <button
          type="button"
          onClick={() =>
            setTestPeriod(TEST_PERIODS[(TEST_PERIODS.indexOf(testPeriod) + 1) % 4] ?? null)
          }
          className={`${TEST_BUTTON} left-3`}
        >
          測試時段：{TEST_PERIOD_LABELS[testPeriod ?? 'auto']}
        </button>
      )}
      {/* 測試用（所有環境都顯示，暫定）：不用真的等 10 分鐘就能測結算流程 */}
      {isStarted && !result && !upload && (
        <button
          type="button"
          onClick={() => {
            const ms = 10 * 60_000;
            addTime(ms);
            // GPS 紀錄的暫存另外存了開始時間，要一起往前推，結算才會算到
            setMeta((current) => current && { ...current, startedAt: current.startedAt - ms });
            const first = track.points[0];
            if (!isGps || !first) return;
            const points = geo.prependTestLead(testLead(first, ms, activityType));
            if (liveMeta) {
              void draft.rewrite({ ...liveMeta, startedAt: liveMeta.startedAt - ms }, points);
            }
          }}
          className={`${TEST_BUTTON} right-3`}
        >
          測試：＋10 分鐘
        </button>
      )}
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div
          className={`mx-auto flex min-h-full w-full max-w-100 flex-col items-center px-6 pt-20 pb-12 transition-colors duration-1000 ${isNight ? 'text-surface' : 'text-primary'}`}
        >
          {isStarted && (
            <div className="flex w-full animate-fade-in flex-col items-center">
              <h1 className="text-display">{zhTW.activityType[activityType]}</h1>
              <p role="timer" className="text-display tabular-nums">
                {formatElapsed(elapsedSec)}
              </p>
              {/* 狀態以文字呈現，圓點顏色只是輔助（NFR-COM-06） */}
              <output
                className={`mt-3 flex h-9 items-center gap-2 rounded-full border-2 border-primary px-7 text-body font-bold text-primary ${isPaused ? 'bg-pink' : 'bg-lime'}`}
              >
                <span
                  aria-hidden="true"
                  className={`size-3 rounded-full ${isPaused ? 'bg-primary' : 'bg-error'}`}
                />
                {isPaused ? zhTW.workout.paused : zhTW.workout.recording}
              </output>
              {/* 只計時沒有距離可顯示，整塊不出現 */}
              {!isGpsOff && (
                <div className="mt-6 w-full">
                  <LiveStatsPanel
                    activityType={activityType}
                    isNight={isNight}
                    distanceM={track.points.length > 0 ? track.distanceM : null}
                    avgSpeedMps={avgSpeedMps}
                    ascentM={track.ascentM}
                  />
                </div>
              )}
              <div className="mt-5 flex w-full justify-center">
                <RecordControls
                  isPaused={isPaused}
                  onPause={pauseRecording}
                  onResume={resumeRecording}
                  // 未滿 10 分鐘不問要不要結束，直接提醒
                  onFinish={() => setEndStep(elapsedSec < MIN_SETTLE_SEC ? 'short' : 'confirm')}
                />
              </div>
            </div>
          )}
          {/* 開始運動就顯示，放在按鈕下方，收起或展開都不會推動按鈕 */}
          {/* 狀態改變時重新展開 */}
          {isStarted && <GpsNotice key={notice} kind={notice} />}
          {/* 角色畫在背景層，這裡只留同樣大小的空位，內容放得下時不會蓋到角色 */}
          {!isGate && <div aria-hidden="true" className={`mt-auto h-35 shrink-0 ${MASCOT_GAP}`} />}
        </div>
      </div>
      {/* 開始前：按鈕放在畫面正中央，提示文字接在它上方 */}
      {!isStarted && step === 'ready' && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-6">
          <div
            className={`pointer-events-auto relative w-full max-w-88 ${isNight ? 'text-surface' : ''}`}
          >
            <h1 className="absolute inset-x-0 bottom-full mb-8 text-center text-[2.75rem] leading-[1.4] font-black whitespace-pre-line">
              {zhTW.workout.ready}
            </h1>
            {/* 和首頁的「開始運動」同一個樣式 */}
            <button
              type="button"
              onClick={() => {
                setCountdown(3);
                setStep('countdown');
                checkOtherAudio();
              }}
              className="focus-ring press-bounce flex h-16 w-full cursor-pointer items-center justify-between rounded-full border-2 border-primary bg-lime px-6 text-title text-primary shadow-card"
            >
              <PlayIcon className="size-7" />
              {zhTW.home.start}
              <ChevronRightIcon className="size-6" />
            </button>
          </div>
        </div>
      )}
      {/* 倒數（Penpot 36），最後的 START 單獨放大淡出 */}
      <div
        aria-live="assertive"
        className={`pointer-events-none absolute inset-0 z-20 ${textTone}`}
      >
        {isCounting && countdown > 0 && (
          <div className="flex flex-col items-center px-6 pt-[22dvh] text-center">
            <span className="flex size-60 items-center justify-center rounded-full bg-surface/50">
              <span className="flex size-50 items-center justify-center rounded-full border-[3px] border-primary bg-lime text-[8.5rem] font-black text-primary tabular-nums">
                {/* 字型的數字偏低，往上修 0.07em 才在圓心 */}
                <span className="-translate-y-[0.07em]">{countdown}</span>
              </span>
            </span>
            <p className="mt-9 text-title font-bold">{zhTW.workout.countdownTitle}</p>
            <p className="mt-2 text-body">
              {isNativeApp()
                ? zhTW.workout.countdownHintApp
                : isWakeLockSupported()
                  ? zhTW.workout.countdownHint
                  : zhTW.workout.keepScreenOn}
            </p>
          </div>
        )}
        {isCounting && countdown === 0 && (
          <div className="flex h-full items-center justify-center">
            <p className="animate-countdown-go text-[5rem] font-black motion-reduce:animate-none">
              {zhTW.workout.countdownGo}
            </p>
          </div>
        )}
      </div>
      <EndDialogs
        step={endStep}
        onClose={() => setEndStep(null)}
        onSettle={settle}
        onAskGiveUp={() => setEndStep('giveUp')}
        onGiveUp={() => void giveUp()}
      />
      <IdlePrompt
        isOpen={isIdleAsking}
        onContinue={() => setIdleAsking(false)}
        onFinish={() => {
          setIdleAsking(false);
          setEndStep(elapsedSec < MIN_SETTLE_SEC ? 'short' : 'confirm');
        }}
      />
    </div>
  );
}

// 結算結果，記在路由 state 裡。GPS 紀錄另有距離、熱量與這次獲得的徽章（#82）
const outcomeSchema = z.object({
  result: z.object({
    startedAt: z.number(),
    endedAt: z.number(),
    durationSec: z.number(),
    distanceM: z.number().nullable().optional(),
    kcal: z.number().nullable().optional(),
    earnedBadgeIds: z.array(z.string()).optional(),
    brokenRecords: z.array(brokenRecordSchema).optional(),
    coins: coinRewardSchema.optional(),
  }),
});
type WorkoutOutcome = z.infer<typeof outcomeSchema>['result'];

// 讀出要恢復的暫存紀錄；找不到就回首頁
function ResumedSession({ activityType, id }: { activityType: ActivityType; id: string }) {
  const [stored, setStored] = useState<StoredRecording | null | undefined>(undefined);
  const userId = useAuth().user?.id ?? null;
  useEffect(() => {
    let isCurrent = true;
    // 只恢復目前使用者還在紀錄中的暫存
    void recordingStore.load(id).then((next) => {
      if (!isCurrent) return;
      setStored(next?.meta.status === 'recording' && next.meta.userId === userId ? next : null);
    });
    return () => {
      isCurrent = false;
    };
  }, [id, userId]);
  if (stored === null) return <Navigate to="/" replace />;
  if (stored === undefined) return <div className="flex-1 bg-sky-morning" />;
  return <LiveSession activityType={activityType} restored={stored} />;
}

// 計時中頁面（#78，Penpot 74–76、38）；GPS 模式接上定位、暫存與上傳（#82）
export function LiveRecordPage() {
  const parsed = activityTypeSchema.safeParse(useParams().activityType);
  const { state } = useLocation();
  const resumeId = gpsStateSchema.safeParse(state).data?.resumeId;
  // 已經結算（看徽章再返回）時直接顯示結算頁，不再恢復暫存
  const isSettled = outcomeSchema.safeParse(state).success;
  if (!parsed.success) return <Navigate to="/workout/select" replace />;
  if (resumeId && !isSettled)
    return <ResumedSession key={resumeId} activityType={parsed.data} id={resumeId} />;
  return <LiveSession key={parsed.data} activityType={parsed.data} />;
}

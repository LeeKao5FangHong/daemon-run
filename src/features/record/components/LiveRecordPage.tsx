import { useEffect, useState } from 'react';
import { Navigate, useBlocker, useLocation, useParams, useNavigate } from 'react-router';
import { z } from 'zod';

import { MascotMotion } from '@/components/MascotMotion';
import { HeaderScenery } from '@/components/HeaderScenery';
import { IconButton } from '@/components/IconButton';
import { BackIcon } from '@/components/icons/BackIcon';
import { ChevronRightIcon } from '@/components/icons/ChevronRightIcon';
import { PlayIcon } from '@/components/icons/PlayIcon';
import { useGoBack } from '@/hooks/useGoBack';
import { zhTW } from '@/locales/zh-TW';
import type { ActivityType } from '@/types/activity';
import { activityTypeSchema } from '@/types/enums';

import { dayPeriod, type DayPeriod } from '../dayPeriod';
import { gpsStateSchema } from '../gpsState';
import { timedRecordSchema, type TimedRecord } from '../timedRecord';
import { useRecordTimer } from '../hooks/useRecordTimer';
import { isWakeLockSupported, useWakeLock } from '../hooks/useWakeLock';
import { EndDialogs, type EndStep } from './EndDialogs';
import { GpsNotice } from './GpsNotice';
import { LiveStatsPanel } from './LiveStatsPanel';
import { PeriodScenery } from './PeriodScenery';
import { RecordControls } from './RecordControls';
import { WorkoutResult } from './WorkoutResult';

function formatElapsed(totalSec: number): string {
  return [Math.floor(totalSec / 3600), Math.floor(totalSec / 60) % 60, totalSec % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}

// 確認捨棄未滿 10 分鐘的紀錄時，回首頁帶的標記
const DISCARDED = 'discarded';

// 計時中離開一律先確認（站內換頁用 useBlocker；重新整理、關分頁用 beforeunload）
function useLeaveWarning(isActive: boolean) {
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
    if (window.confirm(zhTW.workout.leaveConfirm)) blocker.proceed();
    else blocker.reset();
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

// 測試用的時段切換（只在開發環境出現）；null 是照目前時間
const TEST_PERIODS = [null, 'day', 'dusk', 'night'] as const;
const TEST_PERIOD_LABELS = { auto: '自動', day: '白天', dusk: '傍晚', night: '晚上' };
const TEST_BUTTON =
  'focus-ring press-bounce absolute bottom-3 z-30 h-11 cursor-pointer rounded-full border-2 border-primary bg-surface px-4 text-body font-bold text-primary';

// 未滿這個時間不結算
const MIN_SETTLE_SEC = 600;

// 運動代表色，和選擇運動頁的按鈕一致
const ACTIVITY_COLOR: Record<ActivityType, string> = {
  walk: 'bg-activity-walk',
  run: 'bg-activity-run',
  ride: 'bg-activity-ride',
};

function LiveSession({ activityType }: { activityType: ActivityType }) {
  const goBack = useGoBack('/workout/select');
  const navigate = useNavigate();
  const { status, elapsedSec, startedAt, start, pause, resume, addTime } = useRecordTimer();
  const isStarted = startedAt !== null;
  // 開始前：ready 準備 → countdown 倒數。定位在進到這頁之前就做完了（GpsGatePage）
  const [step, setStep] = useState<'ready' | 'countdown'>('ready');
  // 定位畫面的結果決定提示內容；只計時不顯示距離等數據
  const { state: entryState } = useLocation();
  const [gps] = useState(() => gpsStateSchema.safeParse(entryState).data?.gps);
  const isGpsOff = gps === 'off';
  const notice = isGpsOff ? 'off' : gps === 'stable' ? 'active' : 'lost';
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
  useLeaveWarning(isStarted && !result);
  // 從倒數到結算前螢幕保持常亮（暫停中也是）
  useWakeLock((isStarted || step === 'countdown') && !result);
  const [currentPeriod, setPeriod] = useState(() => dayPeriod(Date.now()));
  const [testPeriod, setTestPeriod] = useState<DayPeriod | null>(null);
  const period = testPeriod ?? currentPeriod;
  const isPaused = status === 'paused';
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

  const showResult = () => {
    setEndStep(null);
    if (startedAt !== null) setResult({ startedAt, endedAt: Date.now(), durationSec: elapsedSec });
  };

  // 放棄的紀錄不保存，直接回首頁（AC-REC-07）
  const giveUp = () => void navigate('/', { replace: true, state: DISCARDED });

  // 只計時與訊號穩定：結算時帶著類型與起訖時間到建立紀錄頁（距離目前沒有定位資料，由使用者補），
  // 建立後那裡接完成冒險畫面。訊號不穩的路徑直接看結算頁
  const settle = () => {
    if (gps === undefined || startedAt === null) return showResult();
    const state: TimedRecord = { activityType, startedAt, durationSec: elapsedSec };
    void navigate('/record/new', { replace: true, state });
  };

  if (result) {
    return <WorkoutResult activityType={activityType} {...result} />;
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
        />
        <div className="[&_[data-testid=mountain]]:hidden">
          <HeaderScenery />
        </div>
      </div>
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
      {import.meta.env.DEV && !isGate && (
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
      {/* 只在開發環境出現：不用真的等 10 分鐘就能測結算流程 */}
      {import.meta.env.DEV && isStarted && (
        <button
          type="button"
          onClick={() => addTime(10 * 60_000)}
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
                  <LiveStatsPanel activityType={activityType} isNight={isNight} />
                </div>
              )}
              <div className="mt-5 flex w-full justify-center">
                <RecordControls
                  isPaused={isPaused}
                  onPause={pause}
                  onResume={resume}
                  // 未滿 10 分鐘不問要不要結束，直接提醒
                  onFinish={() => setEndStep(elapsedSec < MIN_SETTLE_SEC ? 'short' : 'confirm')}
                />
              </div>
            </div>
          )}
          {/* 開始運動就顯示，放在按鈕下方，收起或展開都不會推動按鈕 */}
          {isStarted && <GpsNotice kind={notice} />}
          {/* 角色站在上移後的地面上；定位與倒數畫面沒有角色 */}
          {!isGate && (
            <MascotMotion
              type={activityType}
              state={mascotState}
              className="mt-auto mb-[58px] h-35 shrink-0"
            />
          )}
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
              {isWakeLockSupported() ? zhTW.workout.countdownHint : zhTW.workout.keepScreenOn}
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
        onGiveUp={giveUp}
      />
    </div>
  );
}

// 結算結果，記在路由 state 裡
const outcomeSchema = z.object({
  result: z.object({ startedAt: z.number(), endedAt: z.number(), durationSec: z.number() }),
});
type WorkoutOutcome = z.infer<typeof outcomeSchema>['result'];

// 不含 GPS 的計時中頁面（issue #78，Penpot 74–76、38）
export function LiveRecordPage() {
  const parsed = activityTypeSchema.safeParse(useParams().activityType);
  if (!parsed.success) return <Navigate to="/workout/select" replace />;
  return <LiveSession key={parsed.data} activityType={parsed.data} />;
}

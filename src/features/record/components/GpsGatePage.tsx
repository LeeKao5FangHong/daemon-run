import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { HeaderScenery } from '@/components/HeaderScenery';
import { Mascot } from '@/components/Mascot';
import { IconButton } from '@/components/IconButton';
import { BackIcon } from '@/components/icons/BackIcon';
import { ChartIcon } from '@/components/icons/ChartIcon';
import { GpsIcon } from '@/components/icons/GpsIcon';
import { LocationPinIcon } from '@/components/icons/LocationPinIcon';
import { ShieldIcon } from '@/components/icons/ShieldIcon';
import { LocationConsentDialog, useNeedsLocationConsent } from '@/features/user';
import { useGoBack } from '@/hooks/useGoBack';
import { isGpsNeverAsked, isGpsOff, setGps } from '@/lib/gps';
import { zhTW } from '@/locales/zh-TW';

import { dayPeriod } from '../dayPeriod';
import { getLocationSource } from '../geo/getLocationSource';
import type { GpsState } from '../gpsState';
import { POOR_ACCURACY_M } from '../liveTrack';
import { reloadToClearUndo } from '../undoHistory';
import { LocationGate } from './LocationGate';
import { PeriodScenery } from './PeriodScenery';

const copy = zhTW.workout;

const BIG_BUTTON =
  'focus-ring press-bounce h-15 w-full max-w-65 shrink-0 cursor-pointer rounded-full border-2 border-primary text-button-xl text-primary';

const REASONS = [
  { text: copy.permissionRoute, color: 'bg-lime', icon: <LocationPinIcon className="size-5" /> },
  { text: copy.permissionPace, color: 'bg-sky', icon: <ChartIcon className="size-5" /> },
  { text: copy.permissionPrivacy, color: 'bg-pink', icon: <ShieldIcon className="size-5" /> },
];

// checking：正在查瀏覽器是否已經允許定位
type Step = 'checking' | 'permission' | 'denied' | 'locating' | 'stable' | 'weak';

function Heading({ title, text }: { title: string; text: string }) {
  return (
    <div className="mt-8 text-center">
      <h1 className="text-title">{title}</h1>
      <p className="mt-4 text-body whitespace-pre-line">{text}</p>
    </div>
  );
}

// 開始運動前的定位流程（Penpot 32–35）：允許後向瀏覽器要定位，第一個點的水平精度決定
// 訊號穩定或精度不足；被拒時說明如何開啟，並提供只計時與手動輸入（FR-REC-12）。
// 帳號還沒同意定位資料說明時，先取得同意才向瀏覽器要定位（FR-REC-26）。
export function GpsGatePage() {
  const navigate = useNavigate();
  const { search, state } = useLocation();
  const [source] = useState(() => getLocationSource(search));
  const [accuracyM, setAccuracyM] = useState<number | null>(null);
  const goHome = useGoBack('/');
  const needsConsent = useNeedsLocationConsent();
  const [isAskingConsent, setAskingConsent] = useState(false);
  // 停在「無法使用 GPS」是因為不同意，不是瀏覽器沒開權限
  const [isDeclined, setDeclined] = useState(false);
  // 從選擇運動按上一頁回來時直接重新定位；其他情況先查權限，查不了才直接問
  const [step, setStep] = useState<Step>(() => {
    // 設定裡關掉 GPS：瀏覽器就算已經允許也要重新問，按了允許才讀定位
    // 還沒同意定位資料說明也一樣，同意前不讀定位
    if (isGpsOff() || needsConsent) return 'permission';
    if ((state as { relocate?: boolean } | null)?.relocate) return 'locating';
    return navigator.permissions ? 'checking' : 'permission';
  });
  // 瀏覽器已經允許時沒有權限頁，之後的返回直接回首頁
  const [isGranted, setGranted] = useState(false);
  const [isAskingNoGps, setAskingNoGps] = useState(false);
  // 關掉 GPS 又選了「一律不」：不問定位，直接只計時
  const [isSkipped] = useState(() => isGpsOff() && isGpsNeverAsked());
  const [period] = useState(() => dayPeriod(Date.now()));
  const isNight = period === 'night';

  // 還沒開始計時，這時重載不會弄丟紀錄
  useEffect(reloadToClearUndo, []);

  useEffect(() => {
    let isActive = true;
    const decide = (isAllowed: boolean) => {
      if (!isActive) return;
      setGranted(isAllowed);
      setStep((current) =>
        current !== 'checking' ? current : isAllowed ? 'locating' : 'permission',
      );
    };
    void navigator.permissions?.query({ name: 'geolocation' }).then(
      (status) => decide(status.state === 'granted'),
      () => decide(false),
    );
    return () => {
      isActive = false;
    };
  }, []);

  // 搜尋中與精度不足時持續定位；權限被拒或無法定位時顯示說明
  const isWatching = step === 'locating' || step === 'weak';
  useEffect(() => {
    if (!isWatching) return undefined;
    return source.watch(
      (fix) => {
        setAccuracyM(fix.hAccM);
        const isGood = fix.hAccM === null || fix.hAccM <= POOR_ACCURACY_M;
        // 精度不足的畫面等使用者自己選，不自動跳
        setStep((current) => (current !== 'locating' ? current : isGood ? 'stable' : 'weak'));
      },
      () => {
        setDeclined(false);
        setStep('denied');
      },
    );
  }, [isWatching, source]);

  // 定位完成後才選運動
  // 定位畫面留在歷史紀錄裡當「選擇運動」的上一頁
  const choose = async (gps?: GpsState['gps']) => {
    await navigate({ search }, { replace: true, state: { relocate: gps !== 'off' } });
    await navigate('/workout/select', { state: gps ? { gps } : null });
  };

  const startLocating = () => {
    setGps(true);
    setDeclined(false);
    setStep('locating');
  };

  if (isSkipped) return <Navigate to="/workout/select" replace state={{ gps: 'off' }} />;

  let content: ReactNode;
  if (step === 'permission') {
    content = (
      <>
        <Mascot className="h-32 shrink-0" />
        <Heading title={copy.permissionTitle} text={copy.permissionText} />
        <ul className="mt-6 flex w-full max-w-78 flex-col gap-3.5 rounded-3xl border-2 border-primary bg-surface p-5 text-primary">
          {REASONS.map(({ text, color, icon }) => (
            <li key={text} className="flex items-center gap-3.5 text-body">
              <span
                className={`flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-primary ${color}`}
              >
                {icon}
              </span>
              {text}
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => (needsConsent ? setAskingConsent(true) : startLocating())}
          className={`${BIG_BUTTON} mt-12 bg-lime`}
        >
          {copy.allow}
        </button>
        <button
          type="button"
          onClick={() => setStep('denied')}
          className="focus-ring mt-4 h-11 cursor-pointer rounded-full px-6 text-body font-bold"
        >
          {copy.later}
        </button>
      </>
    );
  } else if (step === 'denied') {
    content = (
      <>
        <span className="relative mt-8 flex size-30 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-pink text-primary">
          <GpsIcon className="size-16" />
          <span
            aria-hidden="true"
            className="absolute h-1.5 w-23 rotate-45 rounded-sm bg-primary"
          />
        </span>
        <Heading title={copy.deniedTitle} text={isDeclined ? copy.declinedText : copy.deniedText} />
        {/* 只計時：結束時到建立紀錄頁補距離（#78 的流程） */}
        <button
          type="button"
          onClick={() => void choose('off')}
          className={`${BIG_BUTTON} mt-20 bg-lime`}
        >
          {copy.timerOnly}
        </button>
        <button
          type="button"
          onClick={() => void navigate('/record/new')}
          className={`${BIG_BUTTON} mt-4 bg-sky`}
        >
          {copy.manualInput}
        </button>
      </>
    );
  }

  const isIntro = step === 'permission' || step === 'denied';

  return (
    // data-gate：定位畫面不顯示右上角的選單鈕
    <div data-gate className="relative flex min-h-0 flex-1 flex-col">
      <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
        <PeriodScenery period={period} activityType="run" isBushStill />
        <div className="[&_[data-testid=mountain]]:hidden">
          <HeaderScenery />
        </div>
        <div className="absolute inset-0 backdrop-blur-[3px]" />
      </div>
      {/* 手機與平板的返回鈕；電腦版由頁首提供。允許定位那頁回首頁，之後的畫面回到它（已經允許就回首頁） */}
      <div className="absolute top-0 left-4 z-30 flex h-18 items-center lg:hidden">
        <IconButton
          aria-label={zhTW.nav.back}
          onClick={step === 'permission' || isGranted ? goHome : () => setStep('permission')}
        >
          <BackIcon />
        </IconButton>
      </div>
      {step === 'checking' ? null : isIntro ? (
        <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div
            className={`mx-auto flex w-full max-w-100 flex-col items-center px-6 pt-30 pb-12 ${isNight ? 'text-surface' : 'text-primary'}`}
          >
            {content}
          </div>
        </div>
      ) : (
        <LocationGate
          step={step as 'locating' | 'stable' | 'weak'}
          accuracyM={accuracyM}
          isNight={isNight}
          onCancel={() => setAskingNoGps(true)}
          onWait={() => setStep('locating')}
          onStart={() => void choose()}
          onContinue={() => void choose('stable')}
        />
      )}
      {isAskingConsent && (
        <LocationConsentDialog
          onAgreed={() => {
            setAskingConsent(false);
            startLocating();
          }}
          onDecline={() => {
            setAskingConsent(false);
            setDeclined(true);
            setGps(false);
            setStep('denied');
          }}
          onClose={() => setAskingConsent(false)}
        />
      )}
      <Dialog
        isOpen={isAskingNoGps}
        title={copy.noGpsTitle}
        description={<p className="whitespace-pre-line text-muted">{copy.noGpsText}</p>}
        onClose={() => setAskingNoGps(false)}
      >
        <Button size="dialog" variant="white" onClick={() => setAskingNoGps(false)}>
          {copy.wait}
        </Button>
        <Button size="dialog" onClick={() => void choose('off')}>
          {copy.startWithoutGps}
        </Button>
      </Dialog>
    </div>
  );
}

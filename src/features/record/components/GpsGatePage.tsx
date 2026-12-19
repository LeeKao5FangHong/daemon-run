import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { HeaderScenery } from '@/components/HeaderScenery';
import { HomeMascot } from '@/components/HomeMascot';
import { IconButton } from '@/components/IconButton';
import { BackIcon } from '@/components/icons/BackIcon';
import { ChartIcon } from '@/components/icons/ChartIcon';
import { GpsIcon } from '@/components/icons/GpsIcon';
import { LocationPinIcon } from '@/components/icons/LocationPinIcon';
import { ShieldIcon } from '@/components/icons/ShieldIcon';
import { useGoBack } from '@/hooks/useGoBack';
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
const TEST_BUTTON =
  'focus-ring press-bounce h-11 cursor-pointer rounded-full border-2 border-primary bg-surface px-3 text-small font-bold text-primary';

const REASONS = [
  { text: copy.permissionRoute, color: 'bg-lime', icon: <LocationPinIcon className="size-5" /> },
  { text: copy.permissionPace, color: 'bg-sky', icon: <ChartIcon className="size-5" /> },
  { text: copy.permissionPrivacy, color: 'bg-pink', icon: <ShieldIcon className="size-5" /> },
];

type Step = 'permission' | 'denied' | 'locating' | 'stable' | 'weak';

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
// 開發環境另有測試鈕可以假裝訊號穩定、不穩或失效
export function GpsGatePage() {
  const navigate = useNavigate();
  const { search } = useLocation();
  const [source] = useState(() => getLocationSource(search));
  const [accuracyM, setAccuracyM] = useState<number | null>(null);
  const goHome = useGoBack('/');
  const [step, setStep] = useState<Step>('permission');
  const [isAskingNoGps, setAskingNoGps] = useState(false);
  const [period] = useState(() => dayPeriod(Date.now()));
  const isNight = period === 'night';

  // 還沒開始計時，這時重載不會弄丟紀錄
  useEffect(reloadToClearUndo, []);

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
      () => setStep('denied'),
    );
  }, [isWatching, source]);

  // 定位完成後才選運動
  const choose = (gps?: GpsState['gps']) =>
    void navigate('/workout/select', { replace: true, state: gps ? { gps } : null });

  let content: ReactNode;
  if (step === 'permission') {
    content = (
      <>
        <HomeMascot className="h-32 shrink-0" />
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
          onClick={() => setStep('locating')}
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
        <Heading title={copy.deniedTitle} text={copy.deniedText} />
        {/* 只計時：結束時到建立紀錄頁補距離（#78 的流程） */}
        <button
          type="button"
          onClick={() => choose('off')}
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
      {/* 手機與平板的返回鈕；電腦版由頁首提供。允許定位那頁回首頁，之後的畫面回到它 */}
      <div className="absolute top-0 left-4 z-30 flex h-18 items-center lg:hidden">
        <IconButton
          aria-label={zhTW.nav.back}
          onClick={step === 'permission' ? goHome : () => setStep('permission')}
        >
          <BackIcon />
        </IconButton>
      </div>
      {isIntro ? (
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
          onStart={() => choose()}
          onContinue={() => choose('stable')}
        />
      )}
      {import.meta.env.DEV && step === 'locating' && (
        <div className="absolute inset-x-0 bottom-3 z-30 flex justify-center gap-2 px-3">
          <button type="button" onClick={() => setStep('stable')} className={TEST_BUTTON}>
            {copy.testStable}
          </button>
          <button type="button" onClick={() => setStep('weak')} className={TEST_BUTTON}>
            {copy.testWeak}
          </button>
          <button type="button" onClick={() => setStep('denied')} className={TEST_BUTTON}>
            {copy.testFailed}
          </button>
        </div>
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
        <Button size="dialog" onClick={() => choose('off')}>
          {copy.startWithoutGps}
        </Button>
      </Dialog>
    </div>
  );
}

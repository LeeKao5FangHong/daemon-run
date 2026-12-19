import { AlertIcon } from '@/components/icons/AlertIcon';
import { GpsIcon } from '@/components/icons/GpsIcon';
import { zhTW } from '@/locales/zh-TW';

const copy = zhTW.workout;

const SHEET_BUTTON =
  'focus-ring press-bounce h-15 w-full max-w-65 shrink-0 cursor-pointer rounded-full border-2 border-primary text-button-l text-primary';

type LocationGateProps = {
  // stable：定位完成，等使用者按「繼續」
  step: 'locating' | 'stable' | 'weak';
  // 最近一個定位點的水平精度（公尺）；還沒有時為 null
  accuracyM: number | null;
  isNight: boolean;
  onCancel: () => void;
  onWait: () => void;
  onStart: () => void;
  onContinue: () => void;
};

// 開始前的定位畫面（Penpot 34 搜尋中、35 精度不足，另加訊號穩定）
export function LocationGate({
  step,
  accuracyM,
  isNight,
  onCancel,
  onWait,
  onStart,
  onContinue,
}: LocationGateProps) {
  const tone = isNight ? 'text-surface' : 'text-primary';

  if (step === 'locating' || step === 'stable') {
    const isStable = step === 'stable';
    // 訊號格數：搜尋中 2 格、穩定 4 格
    const strength = isStable ? 4 : 2;
    return (
      <div
        className={`absolute inset-0 flex flex-col items-center overflow-y-auto px-6 pt-[15dvh] ${tone}`}
      >
        {/* 只有外圈的白色在閃，中間的圖示不動 */}
        <span className="relative flex size-60 shrink-0 items-center justify-center">
          <span
            aria-hidden="true"
            className={`absolute inset-0 motion-reduce:animate-none ${isStable ? '' : 'animate-pulse'}`}
          >
            <span className="absolute inset-0 rounded-full bg-surface/30" />
            <span className="absolute inset-7.5 rounded-full bg-surface/70" />
          </span>
          <span className="relative flex size-30 items-center justify-center rounded-full border-2 border-primary bg-lime text-primary">
            <GpsIcon className="size-16" />
          </span>
        </span>
        <output className="mt-8 block text-center text-title font-bold">
          {isStable ? copy.stableTitle : copy.searching}
        </output>
        <p className="mt-2 text-center text-body">
          {isStable ? copy.stableHint : copy.searchingHint}
        </p>
        {/* 畫面不夠高時不被壓扁，和下方按鈕至少隔 24px（放不下就整頁捲動） */}
        <p className="mt-6 mb-6 flex h-13 shrink-0 items-center gap-3 rounded-full border-2 border-primary bg-surface px-8 text-body text-primary">
          {copy.signal}
          <span aria-hidden="true" className="flex items-end gap-1.5">
            {['h-1.5', 'h-3', 'h-4.5', 'h-6'].map((height, index) => (
              <span
                key={height}
                className={`w-2.5 rounded-sm ${height} ${index < strength ? 'bg-primary' : 'bg-line'}`}
              />
            ))}
          </span>
        </p>
        <button
          type="button"
          onClick={isStable ? onContinue : onCancel}
          className={`focus-ring press-bounce mt-auto mb-24 h-12 w-37 shrink-0 cursor-pointer rounded-full border-2 border-primary text-button-l text-primary ${isStable ? 'bg-lime' : 'bg-surface'}`}
        >
          {isStable ? copy.proceed : copy.cancel}
        </button>
      </div>
    );
  }

  return (
    // 圓比搜尋中的畫面小（180／240px），多推 30px 讓兩個圖示的中心在同一位置
    <div className="absolute inset-0 flex flex-col items-center overflow-y-auto pt-[calc(15dvh+1.875rem)]">
      <span className="flex size-45 shrink-0 items-center justify-center rounded-full bg-surface/50">
        <span className="flex size-30 items-center justify-center rounded-full border-2 border-primary bg-yellow text-primary">
          <AlertIcon className="size-14" />
        </span>
      </span>
      <div className="mt-auto flex w-full max-w-120 shrink-0 animate-[sheet-up_300ms_ease-out] flex-col items-center gap-4 rounded-t-[28px] motion-reduce:animate-none border-2 border-b-0 border-primary bg-surface px-6 pt-8 pb-14 text-center text-primary">
        <h1 className="text-title">{copy.weakTitle}</h1>
        <p className="text-body whitespace-pre-line">{copy.weakAccuracy(accuracyM)}</p>
        <p className="rounded-full bg-error-soft px-10 py-2 text-body font-bold text-error">
          {copy.weakChipValue(accuracyM)}
        </p>
        <button type="button" onClick={onWait} className={`${SHEET_BUTTON} bg-lime`}>
          {copy.wait}
        </button>
        <button type="button" onClick={onStart} className={`${SHEET_BUTTON} bg-surface`}>
          {copy.startAnyway}
        </button>
      </div>
    </div>
  );
}

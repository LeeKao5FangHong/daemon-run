import { Switch } from '@/components/Switch';
import { useLocationPermission } from '@/hooks/useLocationPermission';
import { setGps, setGpsNeverAsked, useGpsNeverAsked, useGpsOff } from '@/lib/gps';
import { zhTW } from '@/locales/zh-TW';
import { setMotion, useMotionOff } from '@/lib/motion';
import { setDark, useDark } from '@/lib/theme';

const text = zhTW.user.personal;

// 個人偏好設定：只存在這台裝置
export function PersonalSettings() {
  const isMotionOff = useMotionOff();
  const isDark = useDark();
  const isGpsOff = useGpsOff();
  const isNeverAsked = useGpsNeverAsked();
  const { permission, request } = useLocationPermission();
  // 使用者開著、瀏覽器也沒擋才顯示為開；查不到權限時照使用者的選擇
  const isGpsOn = !isGpsOff && (permission === 'granted' || permission === 'unknown');

  const changeGps = (isOn: boolean) => {
    setGps(isOn);
    // 重新開啟就回到預設的「詢問」，下次關閉不沿用之前的「一律不」
    if (isOn) setGpsNeverAsked(false);
    if (isOn && permission !== 'granted') request();
  };

  return (
    <div className="flex flex-col gap-1">
      <Switch label={text.motion} isChecked={!isMotionOff} onChange={setMotion} />
      <p className="text-small text-muted">{text.motionHint}</p>
      <hr className="my-2 border-t-2 border-primary/10" />
      <Switch label={text.night} isChecked={isDark} onChange={setDark} />
      <p className="text-small text-muted">{text.nightHint}</p>
      <hr className="my-2 border-t-2 border-primary/10" />
      <Switch
        label={text.gps}
        isChecked={isGpsOn}
        onChange={changeGps}
        // 開著 GPS 時用不到，停用
        before={<AskToggle isNever={isNeverAsked} disabled={isGpsOn} />}
      />
      <p className="text-small text-muted">
        {isGpsOff && isNeverAsked ? (
          <>
            {text.gpsNeverHint}
            {permission !== 'denied' && (
              <span className="block opacity-70">{text.gpsRevokeHint}</span>
            )}
          </>
        ) : permission === 'denied' ? (
          text.gpsDenied
        ) : (
          <>
            {text.gpsHint}
            {!isGpsOn && <span className="block opacity-70">{text.gpsRevokeHint}</span>}
          </>
        )}
      </p>
    </div>
  );
}

type AskToggleProps = {
  isNever: boolean;
  disabled: boolean;
};

// 關閉 GPS 後開始運動：一律不（直接只計時）或每次詢問
function AskToggle({ isNever, disabled }: AskToggleProps) {
  const options = [
    { label: text.gpsNever, isNever: true },
    { label: text.gpsAsk, isNever: false },
  ];
  return (
    <fieldset
      aria-label={text.gpsAskLabel}
      className={`relative grid shrink-0 grid-cols-2 overflow-hidden rounded-full border-thin ${disabled ? 'border-disabled-line' : 'border-primary'}`}
    >
      {/* 選中的底色左右滑動，和開關的圓鈕同樣帶一點回彈 */}
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-1/2 rounded-full transition-[translate] duration-300 ease-bounce motion-reduce:transition-none ${disabled ? 'bg-disabled' : 'bg-green'} ${isNever ? '' : 'translate-x-full'}`}
      />
      {options.map((option) => {
        const isSelected = option.isNever === isNever;
        return (
          <button
            key={option.label}
            type="button"
            aria-pressed={isSelected}
            disabled={disabled}
            onClick={() => {
              setGpsNeverAsked(option.isNever);
              // 被瀏覽器封鎖時開關本來就是關的；選「一律不」要一起記成關閉才會生效
              if (option.isNever) setGps(false);
            }}
            className={`focus-ring relative h-7 cursor-pointer rounded-full px-2.5 text-small font-bold transition-colors duration-300 motion-reduce:transition-none disabled:cursor-not-allowed ${isSelected ? (disabled ? 'text-muted' : 'text-primary') : 'text-muted/60'}`}
          >
            {option.label}
          </button>
        );
      })}
    </fieldset>
  );
}

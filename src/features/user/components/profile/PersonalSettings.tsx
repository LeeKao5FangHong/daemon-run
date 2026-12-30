import { useCallback, useId, useState, type ReactNode } from 'react';

import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { SectionTitle } from '@/components/SectionTitle';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Switch } from '@/components/Switch';
import { Toast } from '@/components/Toast';
import { useNeedsLocationConsent } from '@/features/user/hooks/useConsent';
import { useProfile } from '@/features/user/hooks/useProfile';
import { useLocationPermission } from '@/hooks/useLocationPermission';
import { setGps, setGpsNeverAsked, useGpsNeverAsked, useGpsOff } from '@/lib/gps';
import { setMotion, useMotionOff } from '@/lib/motion';
import { setMoreOptionsAutoOpen, useMoreOptionsAutoOpen } from '@/lib/recordPrefs';
import { setDark, useDark } from '@/lib/theme';
import { zhTW } from '@/locales/zh-TW';
import type { UpdateProfileRequest } from '@/types/api/account';
import { activityTypeSchema, unitSystemSchema } from '@/types/enums';

import { LegalLink } from '../consent/LegalLink';
import { LocationConsentDialog } from '../consent/LocationConsentDialog';
import { SoundSettings } from './SoundSettings';

const text = zhTW.user.personal;

const UNIT_OPTIONS = unitSystemSchema.options.map((unit) => ({
  value: unit,
  label: zhTW.unitSystem[unit],
}));
const ACTIVITY_OPTIONS = activityTypeSchema.options.map((type) => ({
  value: type,
  label: zhTW.activityType[type],
}));
// 未選中的底色和通知設定裡的小卡相同（深色模式下比區塊底色深）
const TRACK_CLASS = 'bg-surface';
// 選中的底塊用該運動的顏色，和紀錄總覽一樣
const ACTIVITY_BG = { walk: 'bg-activity-walk', run: 'bg-activity-run', ride: 'bg-activity-ride' };

// 個人偏好設定：動畫、深色模式、GPS、背景音樂、音效只存在這台裝置；單位、預設活動類型存在帳號（FR-PROF-04、05）
export function PersonalSettings() {
  const isMotionOff = useMotionOff();
  const isDark = useDark();
  const isMoreAutoOpen = useMoreOptionsAutoOpen();
  const isGpsOff = useGpsOff();
  const isNeverAsked = useGpsNeverAsked();
  const { permission, request } = useLocationPermission();
  // 帳號還沒同意定位資料說明時顯示為關，打開前先取得同意（FR-PROF-09）
  const needsConsent = useNeedsLocationConsent();
  const [isAskingConsent, setAskingConsent] = useState(false);
  // 使用者開著、瀏覽器也沒擋才顯示為開；查不到權限時照使用者的選擇
  const isGpsOn =
    !needsConsent && !isGpsOff && (permission === 'granted' || permission === 'unknown');

  const turnOnGps = () => {
    setGps(true);
    // 重新開啟就回到預設的「詢問」，下次關閉不沿用之前的「一律不」（FR-PROF-10）
    setGpsNeverAsked(false);
    if (permission !== 'granted') request();
  };
  const changeGps = (isOn: boolean) => {
    if (!isOn) setGps(false);
    else if (needsConsent) setAskingConsent(true);
    else turnOnGps();
  };

  return (
    <div className="flex flex-col gap-5">
      <Section title={text.sectionSound}>
        <SoundSettings />
      </Section>
      <Section title={text.sectionScreen}>
        <Switch label={text.motion} isChecked={!isMotionOff} onChange={setMotion} />
        <p className="text-small text-muted">{text.motionHint}</p>
        <Divider />
        <Switch label={text.night} isChecked={isDark} onChange={setDark} />
        <p className="text-small text-muted">{text.nightHint}</p>
      </Section>
      <Section title={text.sectionOther}>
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
        <LegalLink document="location" className="self-start text-small" />
        {isAskingConsent && (
          <LocationConsentDialog
            onAgreed={() => {
              setAskingConsent(false);
              turnOnGps();
            }}
            onDecline={() => {
              setAskingConsent(false);
              setGps(false);
            }}
            onClose={() => setAskingConsent(false)}
          />
        )}
        <Divider />
        <Switch
          label={text.moreOptionsAutoOpen}
          isChecked={isMoreAutoOpen}
          onChange={setMoreOptionsAutoOpen}
        />
        <p className="text-small text-muted">{text.moreOptionsAutoOpenHint}</p>
        <Divider />
        <AccountPreferences />
      </Section>
    </div>
  );
}

type SectionProps = {
  title: string;
  children: ReactNode;
};

// 個人偏好裡的分區：小標題加該區的設定
function Section({ title, children }: SectionProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-1">
      <SectionTitle id={headingId}>{title}</SectionTitle>
      {children}
    </section>
  );
}

function Divider() {
  return <hr className="my-2 border-t-2 border-primary/10" />;
}

// 選了就儲存，只送出改的那一項；失敗時快取沒變，選項自然回到原本的值
function AccountPreferences() {
  const { profile, isLoading, refetch, updateProfile } = useProfile();
  const [saveError, setSaveError] = useState<string>();
  const dismissError = useCallback(() => setSaveError(undefined), []);

  if (isLoading) return <LoadingState />;
  if (!profile) return <ErrorState onRetry={() => void refetch()} />;

  const save = (changes: UpdateProfileRequest) =>
    void updateProfile(changes).catch(() => setSaveError(zhTW.user.saveFailed));
  const activity = profile.defaultActivityType;

  return (
    <>
      <p className="text-body">{zhTW.user.fields.unitSystem}</p>
      <SegmentedControl
        label={zhTW.user.fields.unitSystem}
        options={UNIT_OPTIONS}
        value={profile.unitSystem}
        onChange={(unitSystem) => save({ unitSystem })}
        isCompact
        className="my-1"
        trackClass={TRACK_CLASS}
      />
      <p className="text-small text-muted">{text.unitHint}</p>
      <Divider />
      <p className="text-body">{zhTW.user.fields.defaultActivityType}</p>
      <SegmentedControl
        label={zhTW.user.fields.defaultActivityType}
        options={ACTIVITY_OPTIONS}
        value={activity}
        onChange={(defaultActivityType) => save({ defaultActivityType })}
        isCompact
        className="my-1"
        trackClass={TRACK_CLASS}
        activeClass={ACTIVITY_BG[activity]}
        activeTextClass="text-primary night:text-ink"
      />
      <p className="text-small text-muted">{text.activityHint}</p>
      <Toast message={saveError} tone="error" onDismiss={dismissError} />
    </>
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
            className={`focus-ring relative h-7 cursor-pointer rounded-full px-2.5 text-small font-bold transition-colors duration-300 motion-reduce:transition-none disabled:cursor-not-allowed ${isSelected ? (disabled ? 'text-muted' : 'text-primary night:text-ink') : 'text-muted/60'}`}
          >
            {option.label}
          </button>
        );
      })}
    </fieldset>
  );
}

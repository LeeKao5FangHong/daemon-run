import { useCallback, useState } from 'react';

import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Switch } from '@/components/Switch';
import { Toast } from '@/components/Toast';
import { useProfile } from '@/features/user/hooks/useProfile';
import { setMotion, useMotionOff } from '@/lib/motion';
import { setDark, useDark } from '@/lib/theme';
import { zhTW } from '@/locales/zh-TW';
import type { UpdateProfileRequest } from '@/types/api/account';
import { activityTypeSchema, unitSystemSchema } from '@/types/enums';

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

// 個人偏好設定：動畫、深色模式只存在這台裝置；單位、預設活動類型存在帳號（FR-PROF-04、05）
export function PersonalSettings() {
  const isMotionOff = useMotionOff();
  const isDark = useDark();

  return (
    <div className="flex flex-col gap-1">
      <Switch label={text.motion} isChecked={!isMotionOff} onChange={setMotion} />
      <p className="text-small text-muted">{text.motionHint}</p>
      <Divider />
      <Switch label={text.night} isChecked={isDark} onChange={setDark} />
      <p className="text-small text-muted">{text.nightHint}</p>
      <Divider />
      <AccountPreferences />
    </div>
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

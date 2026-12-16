import { Switch } from '@/components/Switch';
import { zhTW } from '@/locales/zh-TW';
import { setMotion, useMotionOff } from '@/lib/motion';
import { setDark, useDark } from '@/lib/theme';

const text = zhTW.user.personal;

// 個人偏好設定：只存在這台裝置
export function PersonalSettings() {
  const isMotionOff = useMotionOff();
  const isDark = useDark();

  return (
    <div className="flex flex-col gap-1">
      <Switch label={text.motion} isChecked={!isMotionOff} onChange={setMotion} />
      <p className="text-small text-muted">{text.motionHint}</p>
      <hr className="my-2 border-t-2 border-primary/10" />
      <Switch label={text.night} isChecked={isDark} onChange={setDark} />
      <p className="text-small text-muted">{text.nightHint}</p>
    </div>
  );
}

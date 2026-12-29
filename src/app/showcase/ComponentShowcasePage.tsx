import { ActivityShowcase } from './ActivityShowcase';
import { BadgeEarnedShowcase } from './BadgeEarnedShowcase';
import { ButtonShowcase } from './ButtonShowcase';
import { CardShowcase } from './CardShowcase';
import { DialogShowcase } from './DialogShowcase';
import { FormShowcase } from './FormShowcase';
import { IconShowcase } from './IconShowcase';
import { MascotMotionShowcase } from './MascotMotionShowcase';
import { NotifySettingsShowcase } from './NotifySettingsShowcase';
import { StateShowcase } from './StateShowcase';

// 所有共用元件的展示頁，從選單「元件展示」進入
export function ComponentShowcasePage() {
  return (
    <div className="flex flex-col gap-10">
      <ButtonShowcase />
      <FormShowcase />
      <CardShowcase />
      <DialogShowcase />
      <NotifySettingsShowcase />
      <StateShowcase />
      <ActivityShowcase />
      <BadgeEarnedShowcase />
      <MascotMotionShowcase />
      <IconShowcase />
    </div>
  );
}

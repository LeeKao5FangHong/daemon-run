import { useState } from 'react';

import { NotificationTypeRow, QuietHoursPicker } from '@/features/notify';
import { zhTW } from '@/locales/zh-TW';
import type { NotificationChannel } from '@/types/enums';

import { ShowcaseSection } from './ShowcaseSection';

const text = zhTW.notify;

// Penpot 04「Card / Setting 設定列」、「Sheet / Bottom 底部面板」、「Picker / Wheel 時間滾輪」；
// 只在本頁保存狀態，不呼叫 API
export function NotifySettingsShowcase() {
  const [badge, setBadge] = useState<NotificationChannel[]>(['in_app']);
  const [weekly, setWeekly] = useState<NotificationChannel[]>(['in_app', 'email']);
  const [quiet, setQuiet] = useState({ quietStart: '22:00', quietEnd: '08:00' });

  return (
    <ShowcaseSection title={zhTW.showcase.sections.notifySettings}>
      <div className="flex flex-col gap-4">
        <NotificationTypeRow
          {...text.types.badge_earned}
          channels={['in_app']}
          enabledChannels={badge}
          onChange={setBadge}
        />
        <NotificationTypeRow
          {...text.types.weekly_summary}
          channels={['in_app', 'email']}
          enabledChannels={weekly}
          onChange={setWeekly}
        />
        <NotificationTypeRow
          {...text.types.account_security}
          channels={['email']}
          enabledChannels={['email']}
          lockedNote={text.accountSecurityNote}
        />
        <QuietHoursPicker {...quiet} onChange={setQuiet} />
      </div>
    </ShowcaseSection>
  );
}

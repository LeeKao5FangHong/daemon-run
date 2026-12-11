import { useCallback, useState } from 'react';

import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { Toast } from '@/components/Toast';
import { zhTW } from '@/locales/zh-TW';
import type { NotificationPrefs } from '@/types/api/account';
import type { NotificationChannel } from '@/types/enums';

import { useNotificationPrefs } from '../hooks/useNotificationPrefs';
import { NotificationTypeRow } from './NotificationTypeRow';
import { NotifyPageFrame } from './NotifyPageFrame';
import { QuietHoursPicker } from './QuietHoursPicker';

const text = zhTW.notify;

// MVP 可設定的類型與各自可用的管道（notification.md「通知類型」）
const TYPES = [
  { type: 'personal_record', channels: ['in_app'] },
  { type: 'badge_earned', channels: ['in_app'] },
  { type: 'weekly_summary', channels: ['in_app', 'email'] },
] as const;

export function NotificationSettingsPage() {
  return (
    <NotifyPageFrame title={text.settings} backTo="/notifications">
      <NotificationSettingsContent />
    </NotifyPageFrame>
  );
}

function NotificationSettingsContent() {
  const { query, save } = useNotificationPrefs();
  const [error, setError] = useState<string>();
  const dismiss = useCallback(() => setError(undefined), []);

  if (query.isPending) return <LoadingState />;
  const prefs = query.data;
  if (!prefs) return <ErrorState onRetry={() => void query.refetch()} />;

  const update = (next: NotificationPrefs) =>
    save.mutate(next, { onError: () => setError(text.saveFailed) });

  // 沒存過的類型預設開啟
  const enabledChannels = (
    type: (typeof TYPES)[number]['type'],
    channels: readonly NotificationChannel[],
  ) => {
    const pref = prefs.typePrefs[type];
    if (!pref) return channels;
    return pref.enabled ? pref.channels : [];
  };

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-small font-bold">{text.typesTitle}</h2>
      {TYPES.map(({ type, channels }) => (
        <NotificationTypeRow
          key={type}
          {...text.types[type]}
          channels={channels}
          enabledChannels={enabledChannels(type, channels)}
          onChange={(next) =>
            update({
              ...prefs,
              typePrefs: {
                ...prefs.typePrefs,
                [type]: { enabled: next.length > 0, channels: next },
              },
            })
          }
        />
      ))}
      <NotificationTypeRow
        {...text.types.account_security}
        channels={['email']}
        enabledChannels={['email']}
        lockedNote={text.accountSecurityNote}
      />
      <QuietHoursPicker
        quietStart={prefs.quietStart}
        quietEnd={prefs.quietEnd}
        onChange={(quiet) => update({ ...prefs, ...quiet })}
      />
      <Toast message={error} tone="error" onDismiss={dismiss} />
    </div>
  );
}

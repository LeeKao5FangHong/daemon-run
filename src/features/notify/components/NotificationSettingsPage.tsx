import { useCallback, useState } from 'react';

import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { SceneryPageFrame } from '@/components/SceneryPageFrame';
import { Toast } from '@/components/Toast';
import { zhTW } from '@/locales/zh-TW';
import type { NotificationPrefs } from '@/types/api/account';
import type { NotificationChannel } from '@/types/enums';

import { useNotificationPrefs } from '../hooks/useNotificationPrefs';
import { NotificationTypeRow } from './NotificationTypeRow';
import { QuietHoursPicker } from './QuietHoursPicker';

const text = zhTW.notify;

// MVP 可設定的類型、各自可用的管道與沒存過時的預設管道（notification.md「通知類型」「每週摘要」）。
// API 會回傳預設值；這裡的 defaultChannels 只在 API 沒有回傳該類型時使用。每週摘要信預設關閉
const TYPES = [
  { type: 'personal_record', channels: ['in_app'], defaultChannels: ['in_app'] },
  { type: 'badge_earned', channels: ['in_app'], defaultChannels: ['in_app'] },
  { type: 'weekly_summary', channels: ['in_app', 'email'], defaultChannels: ['in_app'] },
] as const;

export function NotificationSettingsPage() {
  return (
    <SceneryPageFrame title={text.settings} backFallback="/notifications" isSceneryOnDesktop>
      <div className="rounded-card border-2 border-primary bg-cream p-4 shadow-card">
        <NotificationSettingsContent />
      </div>
    </SceneryPageFrame>
  );
}

// 設定頁的通知設定區塊也用這一份
export function NotificationSettingsContent() {
  const { query, save } = useNotificationPrefs();
  const [error, setError] = useState<string>();
  const dismiss = useCallback(() => setError(undefined), []);

  if (query.isPending) return <LoadingState />;
  const prefs = query.data;
  if (!prefs) return <ErrorState onRetry={() => void query.refetch()} />;

  const update = (next: NotificationPrefs) =>
    save.mutate(next, { onError: () => setError(text.saveFailed) });

  // 沒存過的類型用預設管道（AC-NOTI-13）
  const enabledChannels = (
    type: (typeof TYPES)[number]['type'],
    defaultChannels: readonly NotificationChannel[],
  ) => {
    const pref = prefs.typePrefs[type];
    if (!pref) return defaultChannels;
    return pref.enabled ? pref.channels : [];
  };

  return (
    <>
      <div className="@container flex flex-col gap-4">
        <h2 className="text-small font-bold">{text.typesTitle}</h2>
        {/* 放得下兩張時左右兩欄 */}
        <div className="grid gap-4 @xl:grid-cols-2">
          {TYPES.map(({ type, channels, defaultChannels }) => (
            <NotificationTypeRow
              key={type}
              {...text.types[type]}
              channels={channels}
              enabledChannels={enabledChannels(type, defaultChannels)}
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
        </div>
        <QuietHoursPicker
          quietStart={prefs.quietStart}
          quietEnd={prefs.quietEnd}
          onChange={(quiet) => update({ ...prefs, ...quiet })}
        />
      </div>
      <Toast message={error} tone="error" onDismiss={dismiss} />
    </>
  );
}

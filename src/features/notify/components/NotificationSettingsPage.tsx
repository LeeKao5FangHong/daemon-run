import { useCallback, useState, Fragment } from 'react';

import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { SceneryPageFrame } from '@/components/SceneryPageFrame';
import { SectionTitle } from '@/components/SectionTitle';
import { Toast } from '@/components/Toast';
import { zhTW } from '@/locales/zh-TW';
import type { NotificationPrefs } from '@/types/api/account';

import { useNotificationPrefs } from '../hooks/useNotificationPrefs';
import { NotificationTypeRow } from './NotificationTypeRow';
import { QuietHoursPicker } from './QuietHoursPicker';
import { WorkoutReminderEditor } from './WorkoutReminderEditor';

const text = zhTW.notify;

// MVP 可設定的類型與各自可用的管道（notification.md「通知類型」）。沒存過時的預設值由 API 回傳
// （supabase/functions/_shared/notify.ts 的 DEFAULT_TYPE_PREFS），前端不另存一份
const TYPES = [
  { type: 'personal_record', channels: ['in_app'] },
  { type: 'badge_earned', channels: ['in_app'] },
  { type: 'workout_reminder', channels: ['in_app'] },
  { type: 'weekly_summary', channels: ['in_app', 'email'] },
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

  // API 對沒存過的類型回傳預設值（AC-NOTI-13），這裡不用再補
  const enabledChannels = (type: (typeof TYPES)[number]['type']) => {
    const pref = prefs.typePrefs[type];
    return pref?.enabled ? pref.channels : [];
  };

  return (
    <>
      <div className="@container flex flex-col gap-4">
        <SectionTitle as="h2" isMobileOnly className="text-small font-bold">
          {text.typesTitle}
        </SectionTitle>
        {/* 放得下兩張時左右兩欄 */}
        <div className="grid gap-4 @xl:grid-cols-2">
          {TYPES.map(({ type, channels }) => (
            <Fragment key={type}>
              <NotificationTypeRow
                {...text.types[type]}
                channels={channels}
                enabledChannels={enabledChannels(type)}
                onChange={(next) =>
                  update({
                    ...prefs,
                    typePrefs: {
                      ...prefs.typePrefs,
                      [type]: { enabled: next.length > 0, channels: next },
                    },
                  })
                }
              >
                {/* 運動提醒開啟後，星期與時間的設定在同一張小卡裡（Penpot 68） */}
                {type === 'workout_reminder' && enabledChannels(type).length > 0 && (
                  <WorkoutReminderEditor
                    reminders={prefs.workoutReminders}
                    onChange={(workoutReminders) => update({ ...prefs, workoutReminders })}
                  />
                )}
              </NotificationTypeRow>
            </Fragment>
          ))}
          <NotificationTypeRow
            {...text.types.account_security}
            channels={['email']}
            enabledChannels={['email']}
            lockedNote={text.accountSecurityNote}
          />
          {/* 付款結果是交易紀錄，不可關（FR-NOTI-12） */}
          <NotificationTypeRow
            {...text.types.gem_purchase}
            channels={['in_app']}
            enabledChannels={['in_app']}
            lockedNote={text.gemPurchaseNote}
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

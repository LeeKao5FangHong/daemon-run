// 通知的預設值與建立通知的共用函式（05-notification/notification.md）。給 #35、#38、#40 呼叫。
import type { SupabaseClient } from '@supabase/supabase-js';

import type { NotificationChannel, NotificationType } from '../../../src/types/enums.ts';

export const NOTIFICATION_RETENTION_DAYS = 90;

/** 沒有存過設定的使用者套用的勿擾時段 */
export const DEFAULT_QUIET_HOURS = { quietStart: '22:00', quietEnd: '08:00' } as const;

interface TypePref {
  enabled: boolean;
  channels: NotificationChannel[];
}

// 「通知類型」表的預設值；沒列出的類型是後續版本，不建立
const DEFAULT_TYPE_PREFS: Partial<Record<NotificationType, TypePref>> = {
  personal_record: { enabled: true, channels: ['in_app'] },
  badge_earned: { enabled: true, channels: ['in_app'] },
  weekly_summary: { enabled: true, channels: ['in_app', 'email'] },
  account_security: { enabled: true, channels: ['in_app', 'email'] },
};

export interface NewNotification {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string | null;
}

export interface CreatedNotification {
  id: string;
  /** 這則通知的管道（使用者設定） */
  channels: NotificationChannel[];
  /** 勿擾時段延後時的顯示時間（epoch ms）；立即顯示為 null */
  scheduledAt: number | null;
}

/** 回傳新通知的 id；使用者關閉該類型，或 24 小時內已有同類型時回傳 null。admin 是 service role client */
export async function createNotification(
  admin: SupabaseClient,
  notification: NewNotification,
): Promise<string | null> {
  return (await createNotificationDetailed(admin, notification))?.id ?? null;
}

/** 同 createNotification，另外回傳管道與排定時間（每週摘要要依此決定寄信時間） */
export async function createNotificationDetailed(
  admin: SupabaseClient,
  { userId, type, title, body, link }: NewNotification,
): Promise<CreatedNotification | null> {
  const prefs = await admin
    .from('notification_prefs')
    .select('type_prefs, quiet_start, quiet_end')
    .eq('user_id', userId)
    .maybeSingle();
  if (prefs.error) throw prefs.error;

  // 帳號安全不可關
  const pref =
    type === 'account_security'
      ? DEFAULT_TYPE_PREFS.account_security
      : ((prefs.data?.type_prefs as Partial<Record<NotificationType, TypePref>> | undefined)?.[
          type
        ] ?? DEFAULT_TYPE_PREFS[type]);
  if (!pref?.enabled || pref.channels.length === 0) return null;

  const now = Date.now();
  if (type !== 'account_security') {
    // shortcut: 先查再寫，同時呼叫可能各寫一則；真的發生時改成資料庫函式加鎖
    const recent = await admin
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('type', type)
      .gt('created_at', new Date(now - 24 * 60 * 60 * 1000).toISOString());
    if (recent.error) throw recent.error;
    if (recent.count) return null;
  }

  // 勿擾時段只延後每週摘要；個人紀錄與徽章是剛運動完觸發的，立即顯示
  let scheduledAt: number | null = null;
  if (type === 'weekly_summary') {
    const quiet = prefs.data
      ? { quietStart: prefs.data.quiet_start, quietEnd: prefs.data.quiet_end }
      : DEFAULT_QUIET_HOURS;
    if (quiet.quietStart && quiet.quietEnd) {
      const profile = await admin.from('profiles').select('timezone').eq('id', userId).single();
      if (profile.error) throw profile.error;
      const after = afterQuietHours(now, quiet.quietStart, quiet.quietEnd, profile.data.timezone);
      scheduledAt = after === now ? null : after;
    }
  }

  const inserted = await admin
    .from('notifications')
    .insert({
      user_id: userId,
      type,
      channels: pref.channels,
      title,
      body,
      link,
      scheduled_at: scheduledAt === null ? null : new Date(scheduledAt).toISOString(),
    })
    .select('id')
    .single();
  if (inserted.error) throw inserted.error;
  return { id: inserted.data.id as string, channels: pref.channels, scheduledAt };
}

const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** at 落在勿擾時段（依 timeZone，時間為 HH:mm 或 HH:mm:ss）時回傳時段結束的時間，否則回傳 at */
export function afterQuietHours(
  at: number,
  quietStart: string,
  quietEnd: string,
  timeZone: string,
): number {
  const local = toMinutes(
    new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(at),
  );
  const start = toMinutes(quietStart);
  const end = toMinutes(quietEnd);
  const isQuiet = start <= end ? local >= start && local < end : local >= start || local < end;
  if (!isQuiet) return at;
  // shortcut: 日光節約切換當晚會差一小時；支援的使用者時區需要時改用 Temporal
  const wait = (end - local + 24 * 60) % (24 * 60);
  return Math.floor(at / 60_000) * 60_000 + wait * 60_000;
}

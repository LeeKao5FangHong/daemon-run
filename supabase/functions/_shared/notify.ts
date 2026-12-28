// 通知的預設值與建立通知的共用函式（05-notification/notification.md）。給 #35、#38、#40 呼叫。
import type { SupabaseClient } from '@supabase/supabase-js';

import type { NotificationChannel, NotificationType } from '../../../src/types/enums.ts';

export const NOTIFICATION_RETENTION_DAYS = 90;

/**
 * 沒有存過設定的使用者套用的勿擾時段。SQL 函式 unsubscribe_weekly_summary
 * （migration 20261223070000）建立設定時寫死同樣的值，改這裡時要一併改
 */
export const DEFAULT_QUIET_HOURS = { quietStart: '22:00', quietEnd: '08:00' } as const;

export interface TypePref {
  enabled: boolean;
  channels: NotificationChannel[];
}

// 「通知類型」表的預設值；沒列出的類型是後續版本，不建立。
// 每週摘要信預設關閉（notification.md「每週摘要」），使用者要自己勾選信箱。
// 通知設定 API 也用這份預設值，前端不另存。例外：SQL 函式 unsubscribe_weekly_summary
// （migration 20261223070000）沒存過設定時以 ["in_app"] 當每週摘要的預設管道，改這裡時要一併改。
export const DEFAULT_TYPE_PREFS: Partial<Record<NotificationType, TypePref>> = {
  personal_record: { enabled: true, channels: ['in_app'] },
  badge_earned: { enabled: true, channels: ['in_app'] },
  weekly_summary: { enabled: true, channels: ['in_app'] },
  account_security: { enabled: true, channels: ['in_app', 'email'] },
  friend_nudge: { enabled: true, channels: ['in_app'] },
  friend_request: { enabled: true, channels: ['in_app'] },
  // 運動提醒預設關閉，使用者要自己開啟並設定星期與時間
  workout_reminder: { enabled: false, channels: ['in_app'] },
};

/** 有信件樣板的類型；其他類型即使設定裡有信箱，也只建立 App 內通知（否則寄件佇列寄不出去） */
export const EMAIL_TYPES: readonly NotificationType[] = ['account_security', 'weekly_summary'];

export interface NewNotification {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string | null;
  /** 產生信件需要的資料，例如帳號安全信的種類、每週摘要的數字 */
  payload?: Record<string, unknown>;
  /** 同一使用者同一個 key 只建立一則，例如 weekly_summary:2026-12-07 */
  dedupeKey?: string;
  /** 限制這一則可用的管道（每週摘要信的每日上限）；只會從使用者設定的管道中取交集 */
  channelsOverride?: NotificationChannel[];
}

/** 回傳新通知的 id；使用者關閉該類型，或 24 小時內已有同類型時回傳 null。admin 是 service role client */
export async function createNotification(
  admin: SupabaseClient,
  { userId, type, title, body, link, payload, dedupeKey, channelsOverride }: NewNotification,
): Promise<string | null> {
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
  const channels = pref.channels.filter(
    (channel) =>
      (channel !== 'email' || EMAIL_TYPES.includes(type)) &&
      (!channelsOverride || channelsOverride.includes(channel)),
  );
  if (channels.length === 0) return null;

  const now = Date.now();
  // 運動提醒一天可以設定多個時間，不受「同類型 24 小時一則」限制，重複由 dedupeKey 擋
  if (type !== 'account_security' && type !== 'workout_reminder') {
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
  if (type === 'weekly_summary' || type === 'workout_reminder') {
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
      channels,
      title,
      body,
      link,
      payload: payload ?? {},
      dedupe_key: dedupeKey ?? null,
      scheduled_at: scheduledAt === null ? null : new Date(scheduledAt).toISOString(),
    })
    .select('id')
    .single();
  // 同一個 dedupeKey 已經有一則（例如排程重跑）
  if (inserted.error?.code === '23505') return null;
  if (inserted.error) throw inserted.error;
  return inserted.data.id as string;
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

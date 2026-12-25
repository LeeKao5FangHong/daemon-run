// 運動提醒（notification.md「通知類型」：使用者設定的星期與時間，預設關閉）。
// 由 POST /internal/jobs/workout-reminders 每 15 分鐘呼叫；每次處理「剛剛過去的 15 分鐘」內到點的提醒。
import type { SupabaseClient } from '@supabase/supabase-js';

import { createNotification } from './notify.ts';

/** 排程的間隔（分鐘），要和 migration 的 cron 一致；每次檢查最近這麼久內到點的提醒 */
export const WORKOUT_REMINDER_WINDOW_MIN = 15;

export interface ReminderSlot {
  /** 0 為星期日 */
  weekday: number;
  /** HH:mm，使用者時區 */
  time: string;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function localParts(at: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return {
    weekday: WEEKDAYS.indexOf(get('weekday')),
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
    date: `${get('year')}-${get('month')}-${get('day')}`,
  };
}

/**
 * 在 now 之前 WORKOUT_REMINDER_WINDOW_MIN 分鐘內（含 now 當下、不含更早）到點的提醒，
 * 回傳每一個的「當地日期與時間」，給 dedupeKey 用（排程重跑也不會重複發）
 */
export function dueReminders(
  slots: readonly ReminderSlot[],
  now: number,
  timeZone: string,
): { date: string; time: string }[] {
  const local = localParts(now, timeZone);
  const week = 7 * 24 * 60;
  const due: { date: string; time: string }[] = [];
  for (const slot of slots) {
    const slotMinutes = Number(slot.time.slice(0, 2)) * 60 + Number(slot.time.slice(3, 5));
    const since =
      ((((local.weekday - slot.weekday) * 24 * 60 + local.minutes - slotMinutes) % week) + week) %
      week;
    if (since >= WORKOUT_REMINDER_WINDOW_MIN) continue;
    due.push({ date: localParts(now - since * 60_000, timeZone).date, time: slot.time });
  }
  return due;
}

export const WORKOUT_REMINDER_TEXT = {
  title: '運動提醒',
  body: '你設定的運動時間到了，準備好就出發吧！',
} as const;

/** 開啟運動提醒的使用者中，這個時間點到點的提醒各建立一則 App 內通知（勿擾時段內的會延後） */
export async function runWorkoutReminders(
  admin: SupabaseClient,
  now: number,
): Promise<{ created: number }> {
  const prefs = await admin
    .from('notification_prefs')
    .select('user_id, workout_reminders, type_prefs')
    .neq('workout_reminders', '[]');
  if (prefs.error) throw prefs.error;
  const enabled = (prefs.data ?? []).filter(
    (row) =>
      (row.type_prefs as { workout_reminder?: { enabled?: boolean } } | null)?.workout_reminder
        ?.enabled === true,
  );
  if (enabled.length === 0) return { created: 0 };

  const profiles = await admin
    .from('profiles')
    .select('id, timezone')
    .in(
      'id',
      enabled.map((row) => row.user_id as string),
    );
  if (profiles.error) throw profiles.error;
  const timezoneOf = new Map(
    (profiles.data ?? []).map((row) => [row.id as string, row.timezone as string]),
  );

  let created = 0;
  for (const row of enabled) {
    const userId = row.user_id as string;
    const timeZone = timezoneOf.get(userId);
    if (!timeZone) continue;
    for (const { date, time } of dueReminders(
      row.workout_reminders as ReminderSlot[],
      now,
      timeZone,
    )) {
      try {
        const id = await createNotification(admin, {
          userId,
          type: 'workout_reminder',
          ...WORKOUT_REMINDER_TEXT,
          link: '/workout/select',
          dedupeKey: `workout_reminder:${date}:${time}`,
        });
        if (id !== null) created += 1;
      } catch (error) {
        // 一人失敗不影響其他人；log 留作追查
        console.error('workout reminder failed', userId, error);
      }
    }
  }
  return { created };
}

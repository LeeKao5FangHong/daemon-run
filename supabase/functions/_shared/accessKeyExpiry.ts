// 個人存取金鑰到期提醒（#252；05-notification/notification.md「帳號安全通知」、FR-NOTI-10）。
// 由 POST /internal/jobs/access-key-expiry 每天呼叫：金鑰到期前 3 天發一則 App 內安全通知（不寄信），
// 每把金鑰只提醒一次（dedupeKey）。不過期的金鑰沒有到期日，不會被選到。
import type { SupabaseClient } from '@supabase/supabase-js';

import { accountSecurityContent } from './email/accountSecurityContent.ts';
import { FALLBACK_TIME_ZONE } from './accountSecurity.ts';
import { createNotification, type NewNotification } from './notify.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
/** 到期前幾天提醒 */
export const ACCESS_KEY_EXPIRY_REMINDER_DAYS = 3;

export interface ExpiringAccessKey {
  keyId: string;
  userId: string;
  name: string;
  createdAt: number;
  expiresAt: number;
  timeZone: string;
  nickname?: string;
}

export interface AccessKeyExpiryStore {
  /** 到期時間在 (from, to] 之間的金鑰與擁有者的時區、暱稱 */
  expiring(from: number, to: number): Promise<ExpiringAccessKey[]>;
  /** 回傳新通知的 id；這把金鑰已經提醒過（或使用者沒有開啟帳號安全通知）時回傳 null */
  create(input: NewNotification): Promise<string | null>;
}

export async function runAccessKeyExpiryReminders(
  store: AccessKeyExpiryStore,
  now: number,
): Promise<{ created: number }> {
  const remindBefore = ACCESS_KEY_EXPIRY_REMINDER_DAYS * DAY_MS;
  const keys = await store.expiring(now, now + remindBefore);

  let created = 0;
  for (const key of keys) {
    // 有效期限不超過提醒天數的金鑰（1、3 天）建立當下就在提醒範圍內，提醒只是打擾，不發
    if (key.expiresAt - key.createdAt <= remindBefore) continue;
    const content = accountSecurityContent('access_key_expiring', {
      at: now,
      timeZone: key.timeZone,
      nickname: key.nickname,
      keyName: key.name,
      keyExpiresAt: key.expiresAt,
    });
    try {
      const id = await store.create({
        userId: key.userId,
        type: 'account_security',
        title: content.inApp.title,
        body: content.inApp.body,
        link: content.inApp.link,
        dedupeKey: `access_key_expiring:${key.keyId}`,
        channelsOverride: ['in_app'],
      });
      if (id !== null) created += 1;
    } catch (error) {
      // 一把失敗不影響其他金鑰；明天的排程會再試（金鑰還沒到期）
      console.error('access key expiry reminder failed', key.keyId, error);
    }
  }
  return { created };
}

export function supabaseAccessKeyExpiryStore(admin: SupabaseClient): AccessKeyExpiryStore {
  return {
    async expiring(from, to) {
      const { data, error } = await admin
        .from('access_keys')
        .select('id, user_id, name, created_at, expires_at')
        .gt('expires_at', new Date(from).toISOString())
        .lte('expires_at', new Date(to).toISOString());
      if (error) throw error;
      const rows = data as {
        id: string;
        user_id: string;
        name: string;
        created_at: string;
        expires_at: string;
      }[];
      if (rows.length === 0) return [];

      const profiles = await admin
        .from('profiles')
        .select('id, timezone, nickname')
        .in('id', [...new Set(rows.map((row) => row.user_id))]);
      if (profiles.error) throw profiles.error;
      const profileOf = new Map(
        (profiles.data as { id: string; timezone: string | null; nickname: string | null }[]).map(
          (profile) => [profile.id, profile],
        ),
      );
      return rows.map((row) => {
        const profile = profileOf.get(row.user_id);
        return {
          keyId: row.id,
          userId: row.user_id,
          name: row.name,
          createdAt: Date.parse(row.created_at),
          expiresAt: Date.parse(row.expires_at),
          timeZone: profile?.timezone ?? FALLBACK_TIME_ZONE,
          nickname: profile?.nickname ?? undefined,
        };
      });
    },
    create: (input) => createNotification(admin, input),
  };
}

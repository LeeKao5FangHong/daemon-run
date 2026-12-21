// 帳號安全通知（FR-NOTI-06、FR-ACC-02、AC-AUTH-13；40-notify-email-weekly-summary design.md「帳號安全信」）。
// App 內與信箱都送、不可關閉；信件由寄件佇列依 payload 產生。建立失敗只記錄，不影響密碼與刪除帳號的回應。
import type { SupabaseClient } from '@supabase/supabase-js';

import { createNotification } from './notify.ts';

export type AccountSecurityEvent =
  | { kind: 'password_changed'; occurredAt: number }
  | { kind: 'deletion_requested'; occurredAt: number; deletionScheduledAt: number };

const TITLES: Record<AccountSecurityEvent['kind'], string> = {
  password_changed: '密碼已變更',
  deletion_requested: '帳號待刪除',
};

const BODIES: Record<AccountSecurityEvent['kind'], string> = {
  password_changed: '你的密碼已變更，其他裝置都已登出。不是你本人？請立即重設密碼。',
  deletion_requested: '你已申請刪除帳號，30 天內登入即可取消刪除。',
};

export async function notifyAccountSecurity(
  admin: SupabaseClient,
  userId: string,
  event: AccountSecurityEvent,
): Promise<void> {
  try {
    await createNotification(admin, {
      userId,
      type: 'account_security',
      title: TITLES[event.kind],
      body: BODIES[event.kind],
      link: null,
      payload: { ...event },
    });
  } catch (error) {
    console.error('account security notification failed', event.kind, error);
  }
}

// 寄件佇列：認領待寄的通知、組信件、經 Resend 寄出（40-notify-email-weekly-summary design.md
// 「以 notifications 當寄件佇列」；FR-NOTI-06、NFR-NOTI-01、NFR-NOTI-03、NFR-NOTI-04）。
// 由 POST /internal/jobs/dispatch-emails 每 5 分鐘呼叫。
import type { SupabaseClient } from '@supabase/supabase-js';

import type { NotificationType } from '../../../src/types/enums.ts';
import { accountSecurityEmail } from './emails/accountSecurityEmail.ts';
import type { RenderedEmail } from './emails/layout.ts';
import { weeklySummaryEmail } from './emails/weeklySummaryEmail.ts';
import type { WeeklySummaryData } from './weeklySummaryText.ts';

const CLAIM_LIMIT = 50;
/** 退訂連結有效期（notification.md「參數」） */
export const UNSUBSCRIBE_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SENDER = 'daemon run <noreply@daemon-run.app>';

export interface PendingEmail {
  id: string;
  userId: string;
  type: NotificationType;
  payload: Record<string, unknown>;
  email: string;
  nickname: string | null;
  timeZone: string;
}

export interface UnsubscribeTokenRecord {
  tokenHash: string;
  userId: string;
  notificationId: string;
  expiresAt: number;
}

export interface EmailQueue {
  /** 認領信箱已驗證、已到排定時間、還沒寄出的通知 */
  claim(limit: number): Promise<PendingEmail[]>;
  markSent(id: string): Promise<void>;
  /** 寄送失敗：放回佇列，下一次排程重試 */
  release(id: string): Promise<void>;
  /** 組不出信件（沒有樣板或資料不完整）：不再重試，免得一直佔住佇列 */
  markSkipped(id: string): Promise<void>;
  saveUnsubscribeToken(record: UnsubscribeTokenRecord): Promise<void>;
}

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailSender {
  send(message: OutgoingEmail): Promise<void>;
}

export function resendSender(apiKey: string, fetchImpl: typeof fetch = fetch): EmailSender {
  return {
    async send({ to, subject, html, text }) {
      const response = await fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: SENDER, to: [to], subject, html, text }),
      });
      if (!response.ok) {
        throw new Error(`Resend responded ${response.status}: ${await response.text()}`);
      }
    },
  };
}

interface PendingEmailRow {
  id: string;
  user_id: string;
  type: NotificationType;
  payload: Record<string, unknown> | null;
  email: string;
  nickname: string | null;
  timezone: string;
}

export function supabaseEmailQueue(admin: SupabaseClient): EmailQueue {
  return {
    async claim(limit) {
      const { data, error } = await admin.rpc('claim_pending_emails', { p_limit: limit });
      if (error) throw error;
      return (data as PendingEmailRow[]).map((row) => ({
        id: row.id,
        userId: row.user_id,
        type: row.type,
        payload: row.payload ?? {},
        email: row.email,
        nickname: row.nickname,
        timeZone: row.timezone,
      }));
    },
    async markSent(id) {
      const { error } = await admin
        .from('notifications')
        .update({ sent_at: new Date().toISOString(), dispatching_at: null })
        .eq('id', id);
      if (error) throw error;
    },
    async markSkipped(id) {
      const { error } = await admin
        .from('notifications')
        .update({ email_skipped_at: new Date().toISOString(), dispatching_at: null })
        .eq('id', id);
      if (error) throw error;
    },
    async release(id) {
      const { error } = await admin
        .from('notifications')
        .update({ dispatching_at: null })
        .eq('id', id);
      if (error) throw error;
    },
    async saveUnsubscribeToken({ tokenHash, userId, notificationId, expiresAt }) {
      const { error } = await admin.from('email_unsubscribe_tokens').insert({
        token_hash: tokenHash,
        user_id: userId,
        notification_id: notificationId,
        expires_at: new Date(expiresAt).toISOString(),
      });
      if (error) throw error;
    },
  };
}

/** SHA-256 的十六進位字串；退訂 token 只存這個值 */
export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

interface DispatchDeps {
  queue: EmailQueue;
  sender: EmailSender;
  /** 前端網址，信中的連結用 */
  siteUrl: string;
  now?: number;
}

async function render(item: PendingEmail, deps: DispatchDeps, now: number): Promise<RenderedEmail> {
  const nickname = item.nickname ?? '';
  const base = { nickname, timeZone: item.timeZone, siteUrl: deps.siteUrl };
  if (item.type === 'account_security') {
    const payload = item.payload as {
      kind?: string;
      occurredAt?: number;
      deletionScheduledAt?: number;
    };
    const occurredAt = payload.occurredAt ?? now;
    if (payload.kind === 'deletion_requested' && payload.deletionScheduledAt !== undefined) {
      return accountSecurityEmail({
        ...base,
        kind: 'deletion_requested',
        occurredAt,
        deletionScheduledAt: payload.deletionScheduledAt,
      });
    }
    if (payload.kind === 'password_changed') {
      return accountSecurityEmail({ ...base, kind: 'password_changed', occurredAt });
    }
    throw new UnrenderableEmailError(item.type);
  }
  if (item.type === 'weekly_summary') {
    const token = randomToken();
    await deps.queue.saveUnsubscribeToken({
      tokenHash: await sha256Hex(token),
      userId: item.userId,
      notificationId: item.id,
      expiresAt: now + UNSUBSCRIBE_TOKEN_TTL_MS,
    });
    return weeklySummaryEmail({
      ...(item.payload as unknown as WeeklySummaryData),
      nickname,
      siteUrl: deps.siteUrl,
      unsubscribeUrl: `${deps.siteUrl}/unsubscribe?token=${token}`,
    });
  }
  throw new UnrenderableEmailError(item.type);
}

/** 這則通知組不出信件；重試也不會成功 */
class UnrenderableEmailError extends Error {
  constructor(type: NotificationType) {
    super(`no email template or incomplete payload for ${type}`);
    this.name = 'UnrenderableEmailError';
  }
}

/** 寄出這一批待寄的信；個別失敗放回佇列，不影響其他封 */
export async function dispatchPendingEmails(
  deps: DispatchDeps,
): Promise<{ sent: number; failed: number }> {
  const now = deps.now ?? Date.now();
  const items = await deps.queue.claim(CLAIM_LIMIT);
  let sent = 0;
  let failed = 0;
  for (const item of items) {
    let email: RenderedEmail;
    try {
      email = await render(item, deps, now);
    } catch (error) {
      failed += 1;
      console.error('notification email skipped', item.id, error);
      if (error instanceof UnrenderableEmailError) await deps.queue.markSkipped(item.id);
      else await deps.queue.release(item.id);
      continue;
    }
    try {
      await deps.sender.send({ to: item.email, ...email });
    } catch (error) {
      failed += 1;
      console.error('notification email failed', item.id, error);
      await deps.queue.release(item.id);
      continue;
    }
    sent += 1;
    // 信已寄出：寫入失敗只記錄，不放回佇列，也不中斷這一批（認領的時間會讓它 15 分鐘內不被重寄）
    try {
      await deps.queue.markSent(item.id);
    } catch (error) {
      console.error('failed to record a sent email', item.id, error);
    }
  }
  return { sent, failed };
}

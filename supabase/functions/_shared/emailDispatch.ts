// 寄件佇列：認領待寄的通知、組信件、經 Resend 寄出（40-notify-email-weekly-summary design.md
// 「以 notifications 當寄件佇列」；FR-NOTI-06、NFR-NOTI-01、NFR-NOTI-03、NFR-NOTI-04）。
// 由 POST /internal/jobs/dispatch-emails 每 5 分鐘呼叫。
import type { SupabaseClient } from '@supabase/supabase-js';

import type { NotificationType } from '../../../src/types/enums.ts';
import { renderWeeklySummaryEmail } from './email/renderEmail.ts';
import type { EmailSender } from './email/sender.ts';
import { RECORD_LABELS, type WeeklySummaryData } from './weeklySummaryText.ts';

const CLAIM_LIMIT = 50;
/** 信已寄出後寫入 sent_at 的嘗試次數；全部失敗時 15 分鐘後會被重新認領而重寄 */
const MARK_SENT_ATTEMPTS = 3;
/** 退訂連結有效期（notification.md「參數」） */
export const UNSUBSCRIBE_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface PendingEmail {
  id: string;
  userId: string;
  type: NotificationType;
  payload: Record<string, unknown>;
  email: string;
  nickname: string | null;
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

interface PendingEmailRow {
  id: string;
  user_id: string;
  type: NotificationType;
  payload: Record<string, unknown> | null;
  email: string;
  nickname: string | null;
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
  /** 前端網址（APP_URL），信中的連結用 */
  appUrl: string;
  now?: number;
}

interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

/** 通知存的每週摘要數字；欄位缺漏或型別不對時回傳 null（例如資料格式日後改過、手動寫入的列） */
export function parseWeeklySummaryPayload(
  payload: Record<string, unknown>,
): WeeklySummaryData | null {
  const { weekStart, weekEnd, activityCount, kcal, movingSec, newRecords, streakWeeks } = payload;
  if (typeof weekStart !== 'string' || !ISO_DATE.test(weekStart)) return null;
  if (typeof weekEnd !== 'string' || !ISO_DATE.test(weekEnd)) return null;
  if (![activityCount, kcal, movingSec, streakWeeks].every(isCount)) return null;
  if (!Array.isArray(newRecords) || !newRecords.every((record) => record in RECORD_LABELS)) {
    return null;
  }
  return {
    weekStart,
    weekEnd,
    activityCount: activityCount as number,
    kcal: kcal as number,
    movingSec: movingSec as number,
    newRecords: newRecords as WeeklySummaryData['newRecords'],
    streakWeeks: streakWeeks as number,
  };
}

async function render(item: PendingEmail, deps: DispatchDeps, now: number): Promise<RenderedEmail> {
  // 帳號安全信由 api 函式當下直接寄出（_shared/accountSecurity.ts），佇列只有每週摘要
  if (item.type !== 'weekly_summary') throw new UnrenderableEmailError(item.type);
  // 先檢查資料再存 token：資料不完整時重試也不會成功，不該每次都多存一個 token
  const data = parseWeeklySummaryPayload(item.payload);
  if (!data) throw new UnrenderableEmailError(item.type);
  const token = randomToken();
  await deps.queue.saveUnsubscribeToken({
    tokenHash: await sha256Hex(token),
    userId: item.userId,
    notificationId: item.id,
    expiresAt: now + UNSUBSCRIBE_TOKEN_TTL_MS,
  });
  return renderWeeklySummaryEmail({
    ...data,
    nickname: item.nickname ?? '',
    appUrl: deps.appUrl,
    unsubscribeUrl: `${deps.appUrl}/unsubscribe?token=${token}`,
  });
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
      await deps.sender.send({ to: item.email, ...email, tag: item.type });
    } catch (error) {
      failed += 1;
      console.error('notification email failed', item.id, error);
      await deps.queue.release(item.id);
      continue;
    }
    sent += 1;
    await recordSent(deps.queue, item.id);
  }
  return { sent, failed };
}

/**
 * 信已寄出：寫入 sent_at，失敗時再試，避免 15 分鐘後被重新認領而重寄（規格「不重複寄送」）。
 * 全部失敗只記錄，不放回佇列，也不中斷這一批
 */
async function recordSent(queue: EmailQueue, id: string): Promise<void> {
  for (let attempt = 1; attempt <= MARK_SENT_ATTEMPTS; attempt += 1) {
    try {
      await queue.markSent(id);
      return;
    } catch (error) {
      if (attempt === MARK_SENT_ATTEMPTS) console.error('failed to record a sent email', id, error);
    }
  }
}

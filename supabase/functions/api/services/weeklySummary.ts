// 每週摘要（#40；05-notification/notification.md「每週摘要」、FR-NOTI-06、07、NFR-NOTI-01、04）。
// 排程每 15 分鐘呼叫一次：先替使用者時區已過週一 07:00 的使用者產生上週摘要（App 內通知），
// 再寄出到期的摘要信。每次處理的人數有上限，沒處理完的留給下一次。
import { renderWeeklySummaryEmail } from '../../_shared/email/renderEmail.ts';
import {
  weeklySummaryContent,
  type WeeklySummaryStats,
} from '../../_shared/email/weeklySummaryContent.ts';
import { EndpointError } from '../../_shared/errors.ts';
import { createNotificationDetailed } from '../../_shared/notify.ts';
import {
  newNonce,
  signUnsubscribeToken,
  UNSUBSCRIBE_TOKEN_TTL_DAYS,
  verifyUnsubscribeToken,
} from '../../_shared/unsubscribeToken.ts';
import type { ApiDeps } from '../deps.ts';

type WeeklySummaryDeps = Pick<ApiDeps, 'admin' | 'email' | 'appUrl' | 'unsubscribeSecret'>;

export interface WeeklySummaryOptions {
  now?: number;
  /** 每次最多產生與寄出的數量 */
  limit?: number;
  /** 兩封信之間等待的毫秒數；Resend 免費方案每秒最多 2 個請求 */
  sendIntervalMs?: number;
}

export interface WeeklySummaryResult {
  generated: number;
  emailed: number;
  failed: number;
}

const DEFAULT_LIMIT = 50;
const DEFAULT_SEND_INTERVAL_MS = 600;

interface DueUser {
  user_id: string;
  week_start: string;
}

interface DueEmail {
  user_id: string;
  week_start: string;
  summary: WeeklySummaryStats;
  email: string;
  nickname: string | null;
}

export async function runWeeklySummary(
  deps: WeeklySummaryDeps,
  options: WeeklySummaryOptions = {},
): Promise<WeeklySummaryResult> {
  const now = options.now ?? Date.now();
  const limit = options.limit ?? DEFAULT_LIMIT;
  const generated = await generateSummaries(deps, now, limit);
  const { emailed, failed } = await sendDueEmails(deps, now, limit, options.sendIntervalMs);
  return { generated, emailed, failed };
}

/** 產生上週摘要；上週沒有運動只記下已處理、不發（「上週有運動才發」） */
async function generateSummaries(
  deps: WeeklySummaryDeps,
  now: number,
  limit: number,
): Promise<number> {
  const { data, error } = await deps.admin.rpc('weekly_summary_due_users', {
    p_now: new Date(now).toISOString(),
    p_limit: limit,
  });
  if (error) throw error;

  let generated = 0;
  for (const user of data as DueUser[]) {
    try {
      const stats = await summaryStats(deps, user);
      let emailDueAt: number | null = null;
      if (stats.week.count > 0) {
        const { inApp } = weeklySummaryContent(stats);
        // 勿擾時段與使用者的開關由 createNotification 處理；只開信箱時也建立一則（不顯示在通知中心）
        const created = await createNotificationDetailed(deps.admin, {
          userId: user.user_id,
          type: 'weekly_summary',
          ...inApp,
        });
        if (created?.channels.includes('email')) emailDueAt = created.scheduledAt ?? now;
        if (created) generated += 1;
      }
      const claimed = await deps.admin.rpc('claim_weekly_summary', {
        p_user_id: user.user_id,
        p_week_start: user.week_start,
        p_summary: stats,
        p_email_due_at: emailDueAt === null ? null : new Date(emailDueAt).toISOString(),
      });
      if (claimed.error) throw claimed.error;
    } catch (cause) {
      // 不記錄使用者 id 以外的資料；下一次排程會再試
      console.error('weekly summary generation failed', user.user_id, cause);
    }
  }
  return generated;
}

async function summaryStats(deps: WeeklySummaryDeps, user: DueUser): Promise<WeeklySummaryStats> {
  const { data, error } = await deps.admin.rpc('weekly_summary_stats', {
    p_user_id: user.user_id,
    p_week_start: user.week_start,
  });
  if (error) throw error;
  return data as WeeklySummaryStats;
}

async function sendDueEmails(
  deps: WeeklySummaryDeps,
  now: number,
  limit: number,
  sendIntervalMs = DEFAULT_SEND_INTERVAL_MS,
): Promise<{ emailed: number; failed: number }> {
  const { appUrl, unsubscribeSecret } = deps;
  // 摘要信必須附退訂連結（FR-NOTI-06），兩者缺一就不寄，留到設定好之後
  if (!appUrl || !unsubscribeSecret) {
    console.warn('weekly summary emails skipped: APP_URL or UNSUBSCRIBE_SECRET is not set');
    return { emailed: 0, failed: 0 };
  }

  const { data, error } = await deps.admin.rpc('weekly_summary_due_emails', {
    p_now: new Date(now).toISOString(),
    p_limit: limit,
  });
  if (error) throw error;

  let emailed = 0;
  let failed = 0;
  for (const [index, row] of (data as DueEmail[]).entries()) {
    if (index > 0 && sendIntervalMs > 0) await sleep(sendIntervalMs);
    let sent = false;
    try {
      const token = await signUnsubscribeToken(unsubscribeSecret, {
        userId: row.user_id,
        nonce: newNonce(),
        expiresAt: now + UNSUBSCRIBE_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
      });
      const content = weeklySummaryContent(row.summary, { nickname: row.nickname ?? undefined });
      const { html, text } = await renderWeeklySummaryEmail({
        content,
        appUrl,
        unsubscribeUrl: `${appUrl}/unsubscribe?token=${encodeURIComponent(token)}`,
      });
      await deps.email.send({
        to: row.email,
        subject: content.subject,
        html,
        text,
        tag: 'weekly_summary',
      });
      sent = true;
      emailed += 1;
    } catch (cause) {
      failed += 1;
      console.error('weekly summary email failed', row.user_id, cause);
    }
    const marked = await deps.admin.rpc('mark_weekly_summary_email', {
      p_user_id: row.user_id,
      p_week_start: row.week_start,
      p_sent: sent,
    });
    if (marked.error) console.error('weekly summary email mark failed', row.user_id, marked.error);
  }
  return { emailed, failed };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** m***@example.com：結果頁顯示退訂的是哪個信箱，但不完整顯示（設計稿 27-05a） */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at <= 0) return '***';
  return `${email[0]}***${email.slice(at)}`;
}

/**
 * 用退訂連結關閉每週摘要的信箱管道（AC-NOTI-06、NFR-NOTI-04）。免登入；簽章不符、過期或用過
 * 一律回傳 unsubscribe_link_invalid，不透露是哪一種。
 */
export async function unsubscribeWeeklySummary(
  deps: Pick<ApiDeps, 'admin' | 'unsubscribeSecret'>,
  token: string,
): Promise<{ maskedEmail: string }> {
  if (!deps.unsubscribeSecret) throw new EndpointError('unsubscribe_link_invalid');
  const payload = await verifyUnsubscribeToken(deps.unsubscribeSecret, token);
  if (!payload) throw new EndpointError('unsubscribe_link_invalid');
  const { data, error } = await deps.admin.rpc('unsubscribe_weekly_summary_email', {
    p_user_id: payload.userId,
    p_nonce: payload.nonce,
    p_expires_at: new Date(payload.expiresAt).toISOString(),
  });
  if (error) throw error;
  if (typeof data !== 'string') throw new EndpointError('unsubscribe_link_invalid');
  return { maskedEmail: maskEmail(data) };
}

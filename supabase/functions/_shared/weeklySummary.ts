// 每週摘要（FR-NOTI-06、07、notification.md「每週摘要」；40-notify-email-weekly-summary design.md
// 「每週摘要」「每週摘要信的寄送量」）。由 POST /internal/jobs/weekly-summaries 每小時整點呼叫。
// 哪些使用者在這個小時是週一 08:00、上週的數字，由資料庫函式 weekly_summary_candidates 計算。
import type { SupabaseClient } from '@supabase/supabase-js';

import { createNotification, type NewNotification } from './notify.ts';
import type { BrokenRecord } from './personalRecords.ts';
import { weeklySummaryLines, type WeeklySummaryData } from './weeklySummaryText.ts';

/** 24 小時內最多寄出的每週摘要信；寄信服務每天 100 封，保留 30 封給驗證信與帳號安全信 */
export const WEEKLY_SUMMARY_EMAIL_DAILY_LIMIT = 70;

export interface WeeklySummaryCandidate extends WeeklySummaryData {
  userId: string;
  /** 使用者開啟每週摘要的信箱管道，且信箱已驗證 */
  wantsEmail: boolean;
}

export interface WeeklySummaryStore {
  /** 這個小時要收摘要的使用者，依最近登入時間由新到舊 */
  candidates(now: number): Promise<WeeklySummaryCandidate[]>;
  /** 過去 24 小時建立的、含信箱管道的每週摘要數 */
  emailsInLast24h(now: number): Promise<number>;
  /** 回傳新通知的 id；這週已經有摘要時回傳 null */
  create(input: NewNotification): Promise<string | null>;
}

/** 依順序分配剩下的信箱名額，回傳可以寄信的使用者 */
export function allocateEmailSlots(
  ordered: { userId: string; wantsEmail: boolean }[],
  usedInLast24h: number,
  limit: number,
): Set<string> {
  let remaining = Math.max(0, limit - usedInLast24h);
  const allowed = new Set<string>();
  for (const { userId, wantsEmail } of ordered) {
    if (!wantsEmail || remaining === 0) continue;
    allowed.add(userId);
    remaining -= 1;
  }
  return allowed;
}

export async function runWeeklySummaries(
  store: WeeklySummaryStore,
  now: number,
): Promise<{ created: number; emailLimited: number }> {
  const candidates = await store.candidates(now);
  if (candidates.length === 0) return { created: 0, emailLimited: 0 };
  const allowed = allocateEmailSlots(
    candidates,
    await store.emailsInLast24h(now),
    WEEKLY_SUMMARY_EMAIL_DAILY_LIMIT,
  );

  let created = 0;
  let emailLimited = 0;
  for (const { userId, wantsEmail, ...data } of candidates) {
    const limited = wantsEmail && !allowed.has(userId);
    const lines = weeklySummaryLines(data);
    let id: string | null;
    try {
      id = await store.create({
        userId,
        type: 'weekly_summary',
        title: `每週摘要（${lines.range}）`,
        body: [lines.headline, ...lines.details].join('；'),
        link: '/trends',
        dedupeKey: `weekly_summary:${data.weekStart}`,
        payload: { ...data },
        ...(limited ? { channelsOverride: ['in_app' as const] } : {}),
      });
    } catch (error) {
      // 一人失敗不影響其他人；下一個整點已不是他的週一 08 點，這週的摘要會漏掉，log 留作追查
      console.error('weekly summary failed', userId, error);
      continue;
    }
    if (id === null) continue;
    created += 1;
    if (limited) emailLimited += 1;
  }
  // 升級寄信方案的依據（design.md「每週摘要信的寄送量」）
  if (emailLimited > 0) {
    console.warn(`weekly summary email limit reached: ${emailLimited} user(s) got in-app only`);
  }
  return { created, emailLimited };
}

interface CandidateRow {
  user_id: string;
  week_start: string;
  week_end: string;
  activity_count: number;
  kcal: number | string;
  moving_sec: number;
  new_records: BrokenRecord[] | null;
  streak_weeks: number;
  wants_email: boolean;
}

export function supabaseWeeklySummaryStore(admin: SupabaseClient): WeeklySummaryStore {
  return {
    async candidates(now) {
      const { data, error } = await admin.rpc('weekly_summary_candidates', {
        p_now: new Date(now).toISOString(),
      });
      if (error) throw error;
      return (data as CandidateRow[]).map((row) => ({
        userId: row.user_id,
        weekStart: row.week_start,
        weekEnd: row.week_end,
        activityCount: Number(row.activity_count),
        kcal: Number(row.kcal),
        movingSec: Number(row.moving_sec),
        newRecords: row.new_records ?? [],
        streakWeeks: Number(row.streak_weeks),
        wantsEmail: row.wants_email,
      }));
    },
    async emailsInLast24h(now) {
      const { count, error } = await admin
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('type', 'weekly_summary')
        .contains('channels', ['email'])
        .gt('created_at', new Date(now - 24 * 60 * 60 * 1000).toISOString());
      if (error) throw error;
      return count ?? 0;
    },
    create: (input) => createNotification(admin, input),
  };
}

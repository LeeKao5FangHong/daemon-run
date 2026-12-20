import type { SupabaseClient } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { OutgoingEmail } from '../../_shared/email/sender.ts';
import type { WeeklySummaryStats } from '../../_shared/email/weeklySummaryContent.ts';
import { createNotificationDetailed } from '../../_shared/notify.ts';
import { signUnsubscribeToken, verifyUnsubscribeToken } from '../../_shared/unsubscribeToken.ts';
import { maskEmail, runWeeklySummary, unsubscribeWeeklySummary } from './weeklySummary.ts';

vi.mock('../../_shared/notify.ts', () => ({ createNotificationDetailed: vi.fn() }));

const SECRET = 'test-unsubscribe-secret-0123456789abcdef';
// 台北週一 07:00
const NOW = Date.parse('2026-12-06T23:00:00Z');
const USER = '00000000-0000-4000-8000-000000000001';

const totals = { count: 2, distanceM: 8000, movingSec: 3000, runMovingSec: 0, runDistanceM: 0 };
const stats: WeeklySummaryStats = {
  weekStart: '2026-11-30',
  week: totals,
  previous: { ...totals, count: 0 },
  records: [],
  streakWeeks: 0,
  weeklyGoal: 1,
};

type Rpc = (name: string, args: Record<string, unknown>) => { data: unknown; error: unknown };

function fakeAdmin(handlers: Record<string, Rpc>) {
  const calls: { name: string; args: Record<string, unknown> }[] = [];
  const admin = {
    rpc: async (name: string, args: Record<string, unknown>) => {
      calls.push({ name, args });
      const handler = handlers[name];
      return handler ? handler(name, args) : { data: null, error: null };
    },
  } as unknown as SupabaseClient;
  return { admin, calls };
}

describe('runWeeklySummary', () => {
  beforeEach(() => {
    vi.mocked(createNotificationDetailed).mockReset();
  });

  it('上週有運動：建立 App 內通知，記下寄信時間（勿擾時段延後的時間）', async () => {
    const delayed = NOW + 60 * 60 * 1000;
    vi.mocked(createNotificationDetailed).mockResolvedValue({
      id: 'n1',
      channels: ['in_app', 'email'],
      scheduledAt: delayed,
    });
    const { admin, calls } = fakeAdmin({
      weekly_summary_due_users: () => ({
        data: [{ user_id: USER, week_start: '2026-11-30' }],
        error: null,
      }),
      weekly_summary_stats: () => ({ data: stats, error: null }),
      claim_weekly_summary: () => ({ data: true, error: null }),
      weekly_summary_due_emails: () => ({ data: [], error: null }),
    });

    const result = await runWeeklySummary(
      {
        admin,
        email: { send: async () => undefined },
        appUrl: 'https://app.example.com',
        unsubscribeSecret: SECRET,
      },
      { now: NOW },
    );

    expect(result).toEqual({ generated: 1, emailed: 0, failed: 0 });
    expect(vi.mocked(createNotificationDetailed).mock.calls[0]?.[1]).toMatchObject({
      userId: USER,
      type: 'weekly_summary',
      title: '上週運動摘要',
      link: '/trends',
    });
    expect(calls.find((c) => c.name === 'claim_weekly_summary')?.args).toMatchObject({
      p_user_id: USER,
      p_week_start: '2026-11-30',
      p_email_due_at: new Date(delayed).toISOString(),
    });
  });

  it('AC-NOTI-04 信箱管道關閉時不排寄信', async () => {
    vi.mocked(createNotificationDetailed).mockResolvedValue({
      id: 'n1',
      channels: ['in_app'],
      scheduledAt: null,
    });
    const { admin, calls } = fakeAdmin({
      weekly_summary_due_users: () => ({
        data: [{ user_id: USER, week_start: '2026-11-30' }],
        error: null,
      }),
      weekly_summary_stats: () => ({ data: stats, error: null }),
    });
    await runWeeklySummary({ admin, email: { send: async () => undefined } }, { now: NOW });
    expect(calls.find((c) => c.name === 'claim_weekly_summary')?.args.p_email_due_at).toBeNull();
  });

  it('上週沒運動：不建立通知，只記下已處理', async () => {
    const { admin, calls } = fakeAdmin({
      weekly_summary_due_users: () => ({
        data: [{ user_id: USER, week_start: '2026-11-30' }],
        error: null,
      }),
      weekly_summary_stats: () => ({
        data: { ...stats, week: { ...totals, count: 0 } },
        error: null,
      }),
    });
    const result = await runWeeklySummary(
      { admin, email: { send: async () => undefined } },
      { now: NOW },
    );
    expect(createNotificationDetailed).not.toHaveBeenCalled();
    expect(result.generated).toBe(0);
    expect(calls.find((c) => c.name === 'claim_weekly_summary')?.args.p_email_due_at).toBeNull();
  });

  it('寄出到期的摘要信，附可用的退訂連結，並記下結果', async () => {
    const sent: OutgoingEmail[] = [];
    const { admin, calls } = fakeAdmin({
      weekly_summary_due_users: () => ({ data: [], error: null }),
      weekly_summary_due_emails: () => ({
        data: [
          {
            user_id: USER,
            week_start: '2026-11-30',
            summary: stats,
            email: 'a@example.com',
            nickname: '小明',
          },
          {
            user_id: 'u2',
            week_start: '2026-11-30',
            summary: stats,
            email: 'b@example.com',
            nickname: null,
          },
        ],
        error: null,
      }),
    });
    let first = true;
    const result = await runWeeklySummary(
      {
        admin,
        email: {
          send: async (mail) => {
            if (!first) throw new Error('Resend responded 429');
            first = false;
            sent.push(mail);
          },
        },
        appUrl: 'https://app.example.com',
        unsubscribeSecret: SECRET,
      },
      { now: NOW, sendIntervalMs: 0 },
    );

    expect(result).toEqual({ generated: 0, emailed: 1, failed: 1 });
    expect(sent[0]).toMatchObject({ to: 'a@example.com', tag: 'weekly_summary' });
    const token = /unsubscribe\?token=([^"&]+)/.exec(sent[0]?.html ?? '')?.[1];
    expect(token).toBeDefined();
    const payload = await verifyUnsubscribeToken(SECRET, decodeURIComponent(token ?? ''), NOW);
    expect(payload?.userId).toBe(USER);
    expect(payload?.expiresAt).toBe(NOW + 30 * 24 * 60 * 60 * 1000);
    expect(
      calls.filter((c) => c.name === 'mark_weekly_summary_email').map((c) => c.args.p_sent),
    ).toEqual([true, false]);
  });

  it('沒有 APP_URL 或 UNSUBSCRIBE_SECRET 時不寄（信中必須附退訂）', async () => {
    const send = vi.fn();
    const { admin, calls } = fakeAdmin({
      weekly_summary_due_users: () => ({ data: [], error: null }),
    });
    await runWeeklySummary(
      { admin, email: { send }, appUrl: 'https://app.example.com' },
      { now: NOW },
    );
    expect(send).not.toHaveBeenCalled();
    expect(calls.some((c) => c.name === 'weekly_summary_due_emails')).toBe(false);
  });
});

const tokenFor = (expiresAt = Date.now() + 60_000) =>
  signUnsubscribeToken(SECRET, { userId: USER, nonce: 'abcdefghijklmnopqrstuv', expiresAt });

describe('unsubscribeWeeklySummary（AC-NOTI-06、NFR-NOTI-04）', () => {
  it('有效的連結：關閉信箱管道並回傳遮蔽的信箱', async () => {
    const { admin, calls } = fakeAdmin({
      unsubscribe_weekly_summary_email: () => ({ data: 'ming@example.com', error: null }),
    });
    await expect(
      unsubscribeWeeklySummary({ admin, unsubscribeSecret: SECRET }, await tokenFor()),
    ).resolves.toEqual({
      maskedEmail: 'm***@example.com',
    });
    expect(calls[0]?.args).toMatchObject({ p_user_id: USER, p_nonce: 'abcdefghijklmnopqrstuv' });
  });

  it('用過的連結（資料庫回傳 null）無效', async () => {
    const { admin } = fakeAdmin({
      unsubscribe_weekly_summary_email: () => ({ data: null, error: null }),
    });
    await expect(
      unsubscribeWeeklySummary({ admin, unsubscribeSecret: SECRET }, await tokenFor()),
    ).rejects.toMatchObject({
      code: 'unsubscribe_link_invalid',
    });
  });

  it('過期或簽章不符的連結不查資料庫', async () => {
    const { admin, calls } = fakeAdmin({});
    await expect(
      unsubscribeWeeklySummary(
        { admin, unsubscribeSecret: SECRET },
        await tokenFor(Date.now() - 1),
      ),
    ).rejects.toMatchObject({ code: 'unsubscribe_link_invalid' });
    await expect(
      unsubscribeWeeklySummary({ admin, unsubscribeSecret: `${SECRET}x` }, await tokenFor()),
    ).rejects.toMatchObject({
      code: 'unsubscribe_link_invalid',
    });
    expect(calls).toHaveLength(0);
  });
});

describe('maskEmail', () => {
  it.each([
    ['ming@example.com', 'm***@example.com'],
    ['a@b.co', 'a***@b.co'],
    ['broken', '***'],
  ])('%s → %s', (email, masked) => {
    expect(maskEmail(email)).toBe(masked);
  });
});

// 通知信樣板（FR-NOTI-06、NFR-COM-10、NFR-COM-11）
import { describe, expect, it } from 'vitest';

import { accountSecurityEmail } from './accountSecurityEmail.ts';
import { weeklySummaryEmail } from './weeklySummaryEmail.ts';

const site = 'https://daemon-run.app';

describe('AccountSecurityEmail', () => {
  it('FR-NOTI-06 password changed shows the time in the user timezone and cannot be unsubscribed', () => {
    const email = accountSecurityEmail({
      kind: 'password_changed',
      nickname: '小明',
      // 2026-12-14 01:30 UTC = 台北 09:30
      occurredAt: Date.parse('2026-12-14T01:30:00Z'),
      timeZone: 'Asia/Taipei',
      siteUrl: site,
    });

    expect(email.subject).toBe('daemon run 密碼已變更');
    for (const part of [email.html, email.text]) {
      expect(part).toContain('小明');
      expect(part).toContain('2026/12/14 09:30');
      expect(part).toContain('帳號安全通知無法取消訂閱');
      expect(part).toContain(`${site}/forgot-password`);
      expect(part).not.toContain('/unsubscribe');
    }
  });

  it('FR-NOTI-06 deletion requested shows the deletion date and how to cancel', () => {
    const email = accountSecurityEmail({
      kind: 'deletion_requested',
      nickname: '小明',
      occurredAt: Date.parse('2026-12-14T01:30:00Z'),
      deletionScheduledAt: Date.parse('2027-01-13T01:30:00Z'),
      timeZone: 'Asia/Taipei',
      siteUrl: site,
    });

    expect(email.subject).toBe('daemon run 帳號將於 2027/01/13 刪除');
    for (const part of [email.html, email.text]) {
      expect(part).toContain('2027/01/13');
      expect(part).toContain(`${site}/login`);
      expect(part).toContain('帳號安全通知無法取消訂閱');
      expect(part).not.toContain('/unsubscribe');
    }
  });

  it('shows the app icon from a public URL that serves it', () => {
    const email = accountSecurityEmail({
      kind: 'password_changed',
      nickname: '小明',
      occurredAt: 0,
      timeZone: 'UTC',
      siteUrl: site,
    });

    expect(email.html).toContain('src="https://beta.daemon-run.app/email/app-icon.png"');
  });

  it('escapes the nickname in HTML', () => {
    const email = accountSecurityEmail({
      kind: 'password_changed',
      nickname: '<b>x</b>',
      occurredAt: 0,
      timeZone: 'UTC',
      siteUrl: site,
    });

    expect(email.html).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(email.html).not.toContain('<b>x</b>');
  });
});

describe('WeeklySummaryEmail', () => {
  const summary = {
    nickname: '小明',
    weekStart: '2026-12-07',
    weekEnd: '2026-12-13',
    activityCount: 3,
    kcal: 900,
    movingSec: 150 * 60,
    newRecords: ['longestDistance' as const],
    streakWeeks: 4,
  };

  it('FR-NOTI-06 shows kcal, count and moving time, and links to trends and unsubscribe', () => {
    const email = weeklySummaryEmail({
      ...summary,
      siteUrl: site,
      unsubscribeUrl: `${site}/unsubscribe?token=abc`,
    });

    expect(email.subject).toBe('daemon run 每週摘要：12/07–12/13');
    for (const part of [email.html, email.text]) {
      expect(part).toContain('3 次');
      expect(part).toContain('900 大卡');
      expect(part).toContain('2 小時 30 分');
      expect(part).toContain('最長距離');
      expect(part).toContain('連續運動 4 週');
      expect(part).toContain(`${site}/trends`);
      expect(part).toContain(`${site}/unsubscribe?token=abc`);
      expect(part).not.toContain('努力值');
    }
  });

  it('FR-NOTI-06 without new records it says so instead of listing none', () => {
    const email = weeklySummaryEmail({
      ...summary,
      newRecords: [],
      siteUrl: site,
      unsubscribeUrl: `${site}/unsubscribe?token=abc`,
    });

    expect(email.text).not.toContain('新個人紀錄：');
  });
});

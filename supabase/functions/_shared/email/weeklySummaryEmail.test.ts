// 每週摘要信（FR-NOTI-06、notification.md「每週摘要」）
import { describe, expect, it } from 'vitest';

import { renderWeeklySummaryEmail } from './renderEmail.ts';

const appUrl = 'https://daemon-run.app';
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

describe('renderWeeklySummaryEmail', () => {
  it('FR-NOTI-06 shows kcal, count and moving time, and links to trends and unsubscribe', async () => {
    const email = await renderWeeklySummaryEmail({
      ...summary,
      appUrl,
      unsubscribeUrl: `${appUrl}/unsubscribe?token=abc`,
    });

    expect(email.subject).toBe('daemon run 每週摘要：12/07–12/13');
    for (const part of [email.html, email.text]) {
      expect(part).toContain('小明');
      expect(part).toContain('3 次');
      expect(part).toContain('900 大卡');
      expect(part).toContain('2 小時 30 分');
      expect(part).toContain('最長距離');
      expect(part).toContain('連續運動 4 週');
      expect(part).toContain(`${appUrl}/trends`);
      expect(part).toContain(`${appUrl}/unsubscribe?token=abc`);
      expect(part).not.toContain('努力值');
    }
  });

  it('FR-NOTI-06 without new records it says so instead of listing none', async () => {
    const email = await renderWeeklySummaryEmail({
      ...summary,
      newRecords: [],
      appUrl,
      unsubscribeUrl: `${appUrl}/unsubscribe?token=abc`,
    });

    expect(email.text).not.toContain('新個人紀錄：');
  });

  it('uses the shared layout with the app icon', async () => {
    const email = await renderWeeklySummaryEmail({
      ...summary,
      appUrl,
      unsubscribeUrl: `${appUrl}/unsubscribe?token=abc`,
    });

    expect(email.html).toContain('src="https://beta.daemon-run.app/email/app-icon.png"');
  });

  it('escapes the nickname in HTML', async () => {
    const email = await renderWeeklySummaryEmail({
      ...summary,
      nickname: '<b>x</b>',
      appUrl,
      unsubscribeUrl: `${appUrl}/unsubscribe?token=abc`,
    });

    expect(email.html).not.toContain('<b>x</b>');
  });
});

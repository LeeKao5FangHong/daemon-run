// 寄件佇列的寄送流程（FR-NOTI-06、NFR-NOTI-01、NFR-NOTI-04）。資料庫的認領條件在 supabase/tests/notificationEmailQueue.test.ts。
import { describe, expect, it } from 'vitest';

import type { EmailSender, OutgoingEmail } from './email/sender.ts';
import {
  dispatchPendingEmails,
  type EmailQueue,
  type PendingEmail,
  type UnsubscribeTokenRecord,
} from './emailDispatch.ts';

const NOW = Date.parse('2026-12-14T00:05:00Z');
const appUrl = 'https://daemon-run.app';

const weeklyPayload = {
  weekStart: '2026-12-07',
  weekEnd: '2026-12-13',
  activityCount: 3,
  kcal: 900,
  movingSec: 9000,
  newRecords: [],
  streakWeeks: 2,
};

function pending(overrides: Partial<PendingEmail>): PendingEmail {
  return {
    id: 'n1',
    userId: 'u1',
    type: 'weekly_summary',
    payload: weeklyPayload,
    email: 'someone@example.com',
    nickname: '小明',
    ...overrides,
  };
}

function fakeQueue(rows: PendingEmail[]) {
  const sent: string[] = [];
  const released: string[] = [];
  const skipped: string[] = [];
  const tokens: UnsubscribeTokenRecord[] = [];
  const queue: EmailQueue = {
    claim: async () => rows,
    markSent: async (id) => void sent.push(id),
    release: async (id) => void released.push(id),
    markSkipped: async (id) => void skipped.push(id),
    saveUnsubscribeToken: async (record) => void tokens.push(record),
  };
  return { queue, sent, released, skipped, tokens };
}

function recordingSender(failFor: string[] = []) {
  const messages: OutgoingEmail[] = [];
  const sender: EmailSender = {
    send: async (message) => {
      if (failFor.includes(message.to)) throw new Error('resend 500');
      messages.push(message);
    },
  };
  return { sender, messages };
}

describe('dispatchPendingEmails', () => {
  it('sends a weekly summary email and marks it sent', async () => {
    const { queue, sent, released } = fakeQueue([pending({})]);
    const { sender, messages } = recordingSender();

    const result = await dispatchPendingEmails({ queue, sender, appUrl, now: NOW });

    expect(result).toEqual({ sent: 1, failed: 0 });
    expect(sent).toEqual(['n1']);
    expect(released).toEqual([]);
    expect(messages[0]?.to).toBe('someone@example.com');
    expect(messages[0]?.subject).toBe('daemon run 每週摘要：12/07–12/13');
    expect(messages[0]?.tag).toBe('weekly_summary');
  });

  it('a failed send is released for the next run and not marked sent', async () => {
    const { queue, sent, released } = fakeQueue([
      pending({ id: 'n1', email: 'bad@example.com' }),
      pending({ id: 'n2', email: 'ok@example.com' }),
    ]);
    const { sender } = recordingSender(['bad@example.com']);

    const result = await dispatchPendingEmails({ queue, sender, appUrl, now: NOW });

    expect(result).toEqual({ sent: 1, failed: 1 });
    expect(sent).toEqual(['n2']);
    expect(released).toEqual(['n1']);
  });

  it('a notification that cannot become an email is skipped for good, not put back in the queue', async () => {
    const { queue, sent, released, skipped } = fakeQueue([
      pending({ id: 'n1', type: 'badge_earned', payload: {} }),
      // 帳號安全信由 api 函式當下寄出，不經過佇列
      pending({ id: 'n2', type: 'account_security', payload: {} }),
      pending({ id: 'n3' }),
    ]);
    const { sender, messages } = recordingSender();

    const result = await dispatchPendingEmails({ queue, sender, appUrl, now: NOW });

    expect(result).toEqual({ sent: 1, failed: 2 });
    expect(skipped).toEqual(['n1', 'n2']);
    expect(released).toEqual([]);
    expect(sent).toEqual(['n3']);
    expect(messages).toHaveLength(1);
  });

  it('a weekly summary with an incomplete payload is skipped for good and saves no token', async () => {
    const { weekStart: _omitted, ...withoutWeekStart } = weeklyPayload;
    const { queue, released, skipped, tokens } = fakeQueue([
      pending({ id: 'n1', payload: withoutWeekStart }),
      pending({ id: 'n2', payload: { ...weeklyPayload, newRecords: ['notARecord'] } }),
    ]);
    const { sender, messages } = recordingSender();

    const result = await dispatchPendingEmails({ queue, sender, appUrl, now: NOW });

    expect(result).toEqual({ sent: 0, failed: 2 });
    expect(skipped).toEqual(['n1', 'n2']);
    expect(released).toEqual([]);
    expect(tokens).toEqual([]);
    expect(messages).toEqual([]);
  });

  it('recording a sent email is retried so the email is not claimed and sent again', async () => {
    const { queue, sent } = fakeQueue([pending({ id: 'n1' })]);
    let attempts = 0;
    queue.markSent = async (id) => {
      attempts += 1;
      if (attempts < 3) throw new Error('db hiccup');
      sent.push(id);
    };
    const { sender } = recordingSender();

    await dispatchPendingEmails({ queue, sender, appUrl, now: NOW });

    expect(attempts).toBe(3);
    expect(sent).toEqual(['n1']);
  });

  it('a failure to record a sent email does not stop the batch or put the email back', async () => {
    const { queue, sent, released } = fakeQueue([
      pending({ id: 'n1', email: 'a@example.com' }),
      pending({ id: 'n2', email: 'b@example.com' }),
    ]);
    queue.markSent = async (id) => {
      if (id === 'n1') throw new Error('db down');
      sent.push(id);
    };
    const { sender, messages } = recordingSender();

    const result = await dispatchPendingEmails({ queue, sender, appUrl, now: NOW });

    expect(result).toEqual({ sent: 2, failed: 0 });
    expect(messages.map((message) => message.to)).toEqual(['a@example.com', 'b@example.com']);
    expect(sent).toEqual(['n2']);
    expect(released).toEqual([]);
  });

  it('NFR-NOTI-04 each weekly summary email carries its own one-time token, stored only as a hash', async () => {
    const { queue, tokens } = fakeQueue([pending({ id: 'w1' }), pending({ id: 'w2' })]);
    const { sender, messages } = recordingSender();

    await dispatchPendingEmails({ queue, sender, appUrl, now: NOW });

    const urls = messages.map(
      (message) => message.text.match(/\/unsubscribe\?token=([\w-]+)/)?.[1],
    );
    expect(urls[0]).toBeTruthy();
    expect(urls[0]).not.toBe(urls[1]);
    expect(tokens).toHaveLength(2);
    for (const [index, record] of tokens.entries()) {
      expect(record.tokenHash).toMatch(/^[0-9a-f]{64}$/);
      expect(record.tokenHash).not.toContain(urls[index]!);
      expect(record.userId).toBe('u1');
      expect(record.notificationId).toBe(`w${index + 1}`);
      // 30 天後過期
      expect(record.expiresAt).toBe(NOW + 30 * 24 * 60 * 60 * 1000);
    }
  });
});

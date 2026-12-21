// 寄件佇列的寄送流程（FR-NOTI-06、NFR-NOTI-01、NFR-NOTI-04）。資料庫的認領條件在 supabase/tests/notificationEmailQueue.test.ts。
import { describe, expect, it, vi } from 'vitest';

import {
  dispatchPendingEmails,
  resendSender,
  type EmailQueue,
  type EmailSender,
  type OutgoingEmail,
  type PendingEmail,
  type UnsubscribeTokenRecord,
} from './emailDispatch.ts';

const NOW = Date.parse('2026-12-14T00:05:00Z');
const site = 'https://daemon-run.app';

function pending(overrides: Partial<PendingEmail>): PendingEmail {
  return {
    id: 'n1',
    userId: 'u1',
    type: 'account_security',
    payload: { kind: 'password_changed', occurredAt: NOW },
    email: 'someone@example.com',
    nickname: '小明',
    timeZone: 'Asia/Taipei',
    ...overrides,
  };
}

const weeklyPayload = {
  weekStart: '2026-12-07',
  weekEnd: '2026-12-13',
  activityCount: 3,
  kcal: 900,
  movingSec: 9000,
  newRecords: [],
  streakWeeks: 2,
};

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
  it('sends an account security email and marks it sent', async () => {
    const { queue, sent, released } = fakeQueue([pending({})]);
    const { sender, messages } = recordingSender();

    const result = await dispatchPendingEmails({ queue, sender, siteUrl: site, now: NOW });

    expect(result).toEqual({ sent: 1, failed: 0 });
    expect(sent).toEqual(['n1']);
    expect(released).toEqual([]);
    expect(messages[0]?.to).toBe('someone@example.com');
    expect(messages[0]?.subject).toBe('daemon run 密碼已變更');
  });

  it('a failed send is released for the next run and not marked sent', async () => {
    const { queue, sent, released } = fakeQueue([
      pending({ id: 'n1', email: 'bad@example.com' }),
      pending({ id: 'n2', email: 'ok@example.com' }),
    ]);
    const { sender } = recordingSender(['bad@example.com']);

    const result = await dispatchPendingEmails({ queue, sender, siteUrl: site, now: NOW });

    expect(result).toEqual({ sent: 1, failed: 1 });
    expect(sent).toEqual(['n2']);
    expect(released).toEqual(['n1']);
  });

  it('a notification that cannot become an email is skipped for good, not put back in the queue', async () => {
    const { queue, sent, released, skipped } = fakeQueue([
      pending({ id: 'n1', type: 'badge_earned', payload: {} }),
      pending({ id: 'n2', type: 'account_security', payload: {} }),
      pending({ id: 'n3' }),
    ]);
    const { sender, messages } = recordingSender();

    const result = await dispatchPendingEmails({ queue, sender, siteUrl: site, now: NOW });

    expect(result).toEqual({ sent: 1, failed: 2 });
    expect(skipped).toEqual(['n1', 'n2']);
    expect(released).toEqual([]);
    expect(sent).toEqual(['n3']);
    expect(messages).toHaveLength(1);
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

    const result = await dispatchPendingEmails({ queue, sender, siteUrl: site, now: NOW });

    expect(result).toEqual({ sent: 2, failed: 0 });
    expect(messages.map((message) => message.to)).toEqual(['a@example.com', 'b@example.com']);
    expect(sent).toEqual(['n2']);
    expect(released).toEqual([]);
  });

  it('NFR-NOTI-04 each weekly summary email carries its own one-time token, stored only as a hash', async () => {
    const { queue, tokens } = fakeQueue([
      pending({ id: 'w1', type: 'weekly_summary', payload: weeklyPayload }),
      pending({ id: 'w2', type: 'weekly_summary', payload: weeklyPayload }),
    ]);
    const { sender, messages } = recordingSender();

    await dispatchPendingEmails({ queue, sender, siteUrl: site, now: NOW });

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

describe('resendSender', () => {
  it('posts to Resend from noreply@daemon-run.app and throws on a non-2xx response', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('{"id":"1"}', { status: 200 }))
      .mockResolvedValueOnce(new Response('{"message":"quota"}', { status: 429 }));
    const sender = resendSender('re_test', fetchMock as unknown as typeof fetch);
    const message = { to: 'a@example.com', subject: 's', html: '<p>h</p>', text: 't' };

    await sender.send(message);
    await expect(sender.send(message)).rejects.toThrow('429');

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer re_test');
    expect(JSON.parse(init.body as string)).toEqual({
      from: 'daemon run <noreply@daemon-run.app>',
      to: ['a@example.com'],
      subject: 's',
      html: '<p>h</p>',
      text: 't',
    });
  });
});

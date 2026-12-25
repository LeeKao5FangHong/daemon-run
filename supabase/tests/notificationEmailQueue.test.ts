// 寄件佇列的認領與每週摘要信的退訂（40-notify-email-weekly-summary：FR-NOTI-06、NFR-NOTI-04）。
// 認領函式看整個專案的佇列，斷言只看自己帳號的通知。
import { createHash, randomBytes } from 'node:crypto';

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { insertProfile } from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
let user: TestUser;

beforeAll(async () => {
  user = await createTestUser();
  await insertProfile(user.id);
});

afterAll(async () => {
  await user?.cleanup();
});

beforeEach(async () => {
  await admin.from('notifications').delete().eq('user_id', user.id);
  await admin.from('notification_prefs').delete().eq('user_id', user.id);
  await admin.from('email_unsubscribe_tokens').delete().eq('user_id', user.id);
});

async function insertNotification(fields: {
  type?: string;
  channels: string[];
  scheduledAt?: string | null;
}): Promise<string> {
  const { data, error } = await admin
    .from('notifications')
    .insert({
      user_id: user.id,
      type: fields.type ?? 'weekly_summary',
      channels: fields.channels,
      title: '標題',
      body: '內容',
      scheduled_at: fields.scheduledAt ?? null,
    })
    .select('id')
    .single();
  if (error) throw error;
  return data.id as string;
}

async function claimOwn(): Promise<string[]> {
  const { data, error } = await admin.rpc('claim_pending_emails', { p_limit: 500 });
  if (error) throw error;
  return (data as { id: string; user_id: string }[])
    .filter((row) => row.user_id === user.id)
    .map((row) => row.id);
}

describe('claim_pending_emails', () => {
  it('claims only due notifications that have the email channel', async () => {
    const due = await insertNotification({ channels: ['in_app', 'email'] });
    await insertNotification({ channels: ['in_app'] });
    await insertNotification({
      channels: ['in_app', 'email'],
      scheduledAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    });

    expect(await claimOwn()).toEqual([due]);
  });

  it('only weekly summaries are claimed, never skipped ones', async () => {
    await insertNotification({ type: 'personal_record', channels: ['in_app', 'email'] });
    // 帳號安全信由 api 函式當下寄出（_shared/accountSecurity.ts），佇列不能再寄一次
    await insertNotification({ type: 'account_security', channels: ['in_app', 'email'] });
    const skipped = await insertNotification({ channels: ['email'] });
    await admin
      .from('notifications')
      .update({ email_skipped_at: new Date().toISOString() })
      .eq('id', skipped);

    expect(await claimOwn()).toEqual([]);
  });

  it('two concurrent claims never return the same notification', async () => {
    const ids = await Promise.all(
      Array.from({ length: 6 }, () => insertNotification({ channels: ['email'] })),
    );

    const [first, second] = await Promise.all([claimOwn(), claimOwn()]);

    expect(first.filter((id) => second.includes(id))).toEqual([]);
    expect([...first, ...second].toSorted()).toEqual(ids.toSorted());
  });

  it('FR-NOTI-06 an unverified address is never claimed, the in-app notification stays', async () => {
    const created = await admin.auth.admin.createUser({
      email: `test-unverified-${Date.now()}@example.com`,
      password: crypto.randomUUID(),
      email_confirm: false,
    });
    if (created.error) throw created.error;
    const unverifiedId = created.data.user.id;
    try {
      await admin.from('notifications').insert({
        user_id: unverifiedId,
        type: 'weekly_summary',
        channels: ['in_app', 'email'],
        title: '標題',
        body: '內容',
      });

      const { data, error } = await admin.rpc('claim_pending_emails', { p_limit: 500 });
      if (error) throw error;
      expect((data as { user_id: string }[]).some((row) => row.user_id === unverifiedId)).toBe(
        false,
      );
    } finally {
      await admin.auth.admin.deleteUser(unverifiedId);
    }
  });

  it('AC-NOTI-07 a summary delayed by quiet hours is not claimed before its time', async () => {
    await insertNotification({
      type: 'weekly_summary',
      channels: ['in_app', 'email'],
      scheduledAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    });

    expect(await claimOwn()).toEqual([]);
  });

  it('a claim older than 15 minutes can be claimed again, a sent one cannot', async () => {
    const stale = await insertNotification({ channels: ['email'] });
    const sent = await insertNotification({ channels: ['email'] });
    await admin
      .from('notifications')
      .update({ dispatching_at: new Date(Date.now() - 16 * 60 * 1000).toISOString() })
      .eq('id', stale);
    await admin.from('notifications').update({ sent_at: new Date().toISOString() }).eq('id', sent);

    expect(await claimOwn()).toEqual([stale]);
  });
});

async function weeklySummaryPref() {
  const { data } = await admin
    .from('notification_prefs')
    .select('type_prefs, quiet_start, quiet_end')
    .eq('user_id', user.id)
    .maybeSingle();
  return data;
}

async function unsubscribe(hash: string): Promise<string | null> {
  const { data, error } = await admin.rpc('unsubscribe_weekly_summary', { p_token_hash: hash });
  if (error) throw error;
  return data as string | null;
}

async function issueToken(options: { expiresInMs?: number } = {}): Promise<string> {
  const hash = createHash('sha256').update(randomBytes(32)).digest('hex');
  const { error } = await admin.from('email_unsubscribe_tokens').insert({
    token_hash: hash,
    user_id: user.id,
    expires_at: new Date(Date.now() + (options.expiresInMs ?? 60 * 60 * 1000)).toISOString(),
  });
  if (error) throw error;
  return hash;
}

describe('unsubscribe_weekly_summary', () => {
  it('AC-NOTI-06 a valid token turns off only the email channel of the weekly summary', async () => {
    await admin.from('notification_prefs').insert({
      user_id: user.id,
      type_prefs: {
        weekly_summary: { enabled: true, channels: ['in_app', 'email'] },
        badge_earned: { enabled: false, channels: ['in_app'] },
      },
    });

    expect(await unsubscribe(await issueToken())).toBe(user.email);

    const prefs = await weeklySummaryPref();
    expect(prefs?.type_prefs).toEqual({
      weekly_summary: { enabled: true, channels: ['in_app'] },
      badge_earned: { enabled: false, channels: ['in_app'] },
    });
  });

  it('AC-NOTI-06 without saved settings it creates them with the default quiet hours', async () => {
    expect(await unsubscribe(await issueToken())).toBe(user.email);

    const prefs = await weeklySummaryPref();
    expect(prefs?.type_prefs).toEqual({ weekly_summary: { enabled: true, channels: ['in_app'] } });
    expect(prefs?.quiet_start).toBe('22:00:00');
    expect(prefs?.quiet_end).toBe('08:00:00');
  });

  it('AC-NOTI-06 a used token changes nothing the second time', async () => {
    const hash = await issueToken();
    await unsubscribe(hash);
    await admin
      .from('notification_prefs')
      .update({ type_prefs: { weekly_summary: { enabled: true, channels: ['in_app', 'email'] } } })
      .eq('user_id', user.id);

    expect(await unsubscribe(hash)).toBeNull();
    expect((await weeklySummaryPref())?.type_prefs).toEqual({
      weekly_summary: { enabled: true, channels: ['in_app', 'email'] },
    });
  });

  it('AC-NOTI-06 an expired or unknown token changes nothing', async () => {
    const expired = await issueToken({ expiresInMs: -1000 });
    const unknown = createHash('sha256').update('unknown').digest('hex');

    expect(await unsubscribe(expired)).toBeNull();
    expect(await unsubscribe(unknown)).toBeNull();
    expect(await weeklySummaryPref()).toBeNull();
  });
});

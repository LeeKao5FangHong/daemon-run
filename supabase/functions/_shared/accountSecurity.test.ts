import type { SupabaseClient } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { notifyAccountSecurity } from './accountSecurity.ts';
import type { OutgoingEmail } from './email/sender.ts';
import { createNotification } from './notify.ts';

vi.mock('./notify.ts', () => ({ createNotification: vi.fn(async () => 'notification-id') }));

function fakeAdmin(timezone: string | null) {
  const profiles = {
    select: () => profiles,
    eq: () => profiles,
    maybeSingle: async () => ({ data: timezone ? { timezone } : null, error: null }),
  };
  return { from: () => profiles } as unknown as SupabaseClient;
}

const AT = Date.parse('2026-12-20T07:30:00Z');

describe('notifyAccountSecurity', () => {
  beforeEach(() => {
    vi.mocked(createNotification).mockClear();
    vi.mocked(createNotification).mockResolvedValue('notification-id');
  });

  it('建立一則 App 內通知並寄一封信，時間依使用者時區', async () => {
    const sent: OutgoingEmail[] = [];
    await notifyAccountSecurity(
      {
        admin: fakeAdmin('America/New_York'),
        email: { send: async (mail) => void sent.push(mail) },
        appUrl: 'https://app.example.com',
      },
      { userId: 'user-1', email: 'a@example.com', kind: 'password_changed', at: AT },
    );

    expect(createNotification).toHaveBeenCalledOnce();
    expect(vi.mocked(createNotification).mock.calls[0]?.[1]).toMatchObject({
      userId: 'user-1',
      type: 'account_security',
      title: '密碼已變更',
      body: expect.stringContaining('2026/12/20（日）02:30'),
      payload: { icon: { kind: 'password' } },
    });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      to: 'a@example.com',
      subject: '你的 daemon run 密碼已變更',
      tag: 'account_security.password_changed',
    });
    expect(sent[0]?.html).toContain('https://app.example.com/forgot-password');
  });

  it('新裝置登入的通知帶裝置種類當圖示，沒給時當作電腦', async () => {
    const run = async (deviceKind?: 'desktop' | 'mobile') => {
      vi.mocked(createNotification).mockClear();
      await notifyAccountSecurity(
        { admin: fakeAdmin(null), email: { send: async () => undefined } },
        { userId: 'user-1', email: 'a@example.com', kind: 'new_device', deviceKind, at: AT },
      );
      return vi.mocked(createNotification).mock.calls[0]?.[1].payload;
    };
    expect(await run('mobile')).toEqual({ icon: { kind: 'device', device: 'mobile' } });
    expect(await run()).toEqual({ icon: { kind: 'device', device: 'desktop' } });
  });

  it('沒有個人資料時用台北時間', async () => {
    const sent: OutgoingEmail[] = [];
    await notifyAccountSecurity(
      { admin: fakeAdmin(null), email: { send: async (mail) => void sent.push(mail) } },
      { userId: 'user-1', email: 'a@example.com', kind: 'password_changed', at: AT },
    );
    expect(sent[0]?.text).toContain('15:30');
  });

  it('寄信失敗或建立通知失敗都不丟錯，另一個管道照常', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(createNotification).mockRejectedValueOnce(new Error('db down'));
    const send = vi.fn(async () => {
      throw new Error('Resend responded 500');
    });

    await expect(
      notifyAccountSecurity(
        { admin: fakeAdmin('Asia/Taipei'), email: { send } },
        { userId: 'user-1', email: 'a@example.com', kind: 'new_device', at: AT },
      ),
    ).resolves.toBeUndefined();
    expect(send).toHaveBeenCalledOnce();
    expect(error).toHaveBeenCalledTimes(2);
    error.mockRestore();
  });
});

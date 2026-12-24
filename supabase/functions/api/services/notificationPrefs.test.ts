// 通知設定的預設值（FR-NOTI-04、06、AC-NOTI-13）：每週摘要沒存過時只有 App 內，存過的設定照舊。
import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';

import { createNotification } from '../../_shared/notify.ts';
import type { SessionInfo } from '../session.ts';
import { getNotificationPrefs } from './account.ts';

function sessionWith(row: Record<string, unknown> | null): SessionInfo {
  const query = {
    select: () => query,
    eq: () => query,
    maybeSingle: async () => ({ data: row, error: null }),
  };
  return {
    userId: 'user-1',
    email: 'someone@example.com',
    emailVerified: true,
    accessToken: 'token',
    db: { from: () => query } as unknown as SupabaseClient,
  };
}

describe('notification prefs defaults', () => {
  it('AC-NOTI-13 a user who never saved settings gets the weekly summary in the app only', async () => {
    const prefs = await getNotificationPrefs(sessionWith(null));

    expect(prefs.typePrefs.weekly_summary).toEqual({ enabled: true, channels: ['in_app'] });
  });

  it('AC-NOTI-13 saved settings without a weekly summary entry also use the default', async () => {
    const prefs = await getNotificationPrefs(
      sessionWith({
        type_prefs: { badge_earned: { enabled: false, channels: ['in_app'] } },
        quiet_start: '22:00:00',
        quiet_end: '08:00:00',
        workout_reminders: [],
      }),
    );

    expect(prefs.typePrefs.weekly_summary).toEqual({ enabled: true, channels: ['in_app'] });
    expect(prefs.typePrefs.badge_earned).toEqual({ enabled: false, channels: ['in_app'] });
  });

  it('a saved weekly summary with email is kept as saved', async () => {
    const prefs = await getNotificationPrefs(
      sessionWith({
        type_prefs: { weekly_summary: { enabled: true, channels: ['in_app', 'email'] } },
        quiet_start: null,
        quiet_end: null,
        workout_reminders: [],
      }),
    );

    expect(prefs.typePrefs.weekly_summary).toEqual({
      enabled: true,
      channels: ['in_app', 'email'],
    });
  });
});

function adminRecordingInsert(prefsRow: Record<string, unknown> | null) {
  const inserted: Record<string, unknown>[] = [];
  const chain = (result: unknown) => {
    const query: Record<string, unknown> = {};
    for (const name of ['select', 'eq']) query[name] = () => query;
    query.gt = async () => result;
    query.maybeSingle = async () => result;
    query.single = async () => result;
    return query;
  };
  const admin = {
    from: (table: string) => {
      if (table === 'notification_prefs') return chain({ data: prefsRow, error: null });
      if (table === 'profiles') return chain({ data: { timezone: 'Asia/Taipei' }, error: null });
      return {
        ...chain({ count: 0, error: null }),
        insert: (row: Record<string, unknown>) => {
          inserted.push(row);
          return chain({ data: { id: 'n1' }, error: null });
        },
      };
    },
  } as unknown as SupabaseClient;
  return { admin, inserted };
}

describe('createNotification channels', () => {
  it('a type without an email template never gets the email channel, even if saved', async () => {
    const { admin, inserted } = adminRecordingInsert({
      type_prefs: { personal_record: { enabled: true, channels: ['in_app', 'email'] } },
      quiet_start: null,
      quiet_end: null,
    });

    await createNotification(admin, {
      userId: 'user-1',
      type: 'personal_record',
      title: '破個人紀錄了！',
      body: '內容',
      link: '/history/a',
    });

    expect(inserted[0]?.channels).toEqual(['in_app']);
  });

  it('a type saved with only the email channel but no template creates nothing', async () => {
    const { admin, inserted } = adminRecordingInsert({
      type_prefs: { badge_earned: { enabled: true, channels: ['email'] } },
      quiet_start: null,
      quiet_end: null,
    });

    const id = await createNotification(admin, {
      userId: 'user-1',
      type: 'badge_earned',
      title: '獲得新徽章',
      body: '內容',
      link: '/badges',
    });

    expect(id).toBeNull();
    expect(inserted).toEqual([]);
  });
});

describe('createNotification default for weekly summary', () => {
  it('AC-NOTI-13 without saved settings the weekly summary is created for in-app only', async () => {
    let inserted: Record<string, unknown> | undefined;
    const chain = (result: unknown) => {
      const query: Record<string, unknown> = {};
      for (const name of ['select', 'eq']) query[name] = () => query;
      // 24 小時內同類型的計數查詢以 gt 結尾
      query.gt = async () => result;
      query.maybeSingle = async () => result;
      query.single = async () => result;
      return query;
    };
    const admin = {
      from: (table: string) => {
        if (table === 'notification_prefs') return chain({ data: null, error: null });
        if (table === 'profiles') return chain({ data: { timezone: 'Asia/Taipei' }, error: null });
        return {
          ...chain({ count: 0, error: null }),
          insert: (row: Record<string, unknown>) => {
            inserted = row;
            return chain({ data: { id: 'n1' }, error: null });
          },
        };
      },
    } as unknown as SupabaseClient;

    await createNotification(admin, {
      userId: 'user-1',
      type: 'weekly_summary',
      title: '每週摘要',
      body: '內容',
      link: '/trends',
    });

    expect(inserted?.channels).toEqual(['in_app']);
  });
});

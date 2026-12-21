// 通知設定的預設值（FR-NOTI-04、06、AC-NOTI-09）：每週摘要沒存過時只有 App 內，存過的設定照舊。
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
  it('AC-NOTI-09 a user who never saved settings gets the weekly summary in the app only', async () => {
    const prefs = await getNotificationPrefs(sessionWith(null));

    expect(prefs.typePrefs.weekly_summary).toEqual({ enabled: true, channels: ['in_app'] });
  });

  it('AC-NOTI-09 saved settings without a weekly summary entry also use the default', async () => {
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

describe('createNotification default for weekly summary', () => {
  it('AC-NOTI-09 without saved settings the weekly summary is created for in-app only', async () => {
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

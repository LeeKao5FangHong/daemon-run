// 建立通知的共用函式（FR-NOTI-04、07）
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createNotification } from '../functions/_shared/notify.ts';
import { callApi } from './helpers/api.ts';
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

const content = { title: '標題', body: '內容', link: null };

async function unreadCount(): Promise<number> {
  const response = await callApi<{ unreadCount: number }>('GET /notifications', { user });
  return response.body.unreadCount;
}

describe('createNotification', () => {
  it('AC-NOTI-01 a personal record adds one unread notification, at most one a day', async () => {
    const input = { userId: user.id, type: 'personal_record' as const, ...content };

    const first = await createNotification(admin, input);
    const second = await createNotification(admin, input);

    expect(first).not.toBeNull();
    expect(second).toBeNull();
    expect(await unreadCount()).toBe(1);
  });

  it('AC-NOTI-04 weekly summary with email off is created for in-app only', async () => {
    await admin.from('notification_prefs').upsert({
      user_id: user.id,
      type_prefs: { weekly_summary: { enabled: true, channels: ['in_app'] } },
    });

    const id = await createNotification(admin, {
      userId: user.id,
      type: 'weekly_summary',
      ...content,
    });

    const row = await admin.from('notifications').select('channels').eq('id', id!).single();
    expect(row.data?.channels).toEqual(['in_app']);
  });

  it('a type that is turned off creates nothing', async () => {
    await admin.from('notification_prefs').upsert({
      user_id: user.id,
      type_prefs: { badge_earned: { enabled: false, channels: ['in_app'] } },
    });

    const id = await createNotification(admin, {
      userId: user.id,
      type: 'badge_earned',
      ...content,
    });

    expect(id).toBeNull();
  });
});

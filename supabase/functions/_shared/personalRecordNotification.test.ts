// 破個人紀錄的 App 內通知（FR-NOTI-01、02、07）
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./notify.ts', () => ({ createNotification: vi.fn(async () => 'notification-id') }));

import type { SupabaseClient } from '@supabase/supabase-js';

import { createNotification } from './notify.ts';
import { notifyBrokenRecords } from './personalRecordNotification.ts';

const admin = {} as SupabaseClient;

beforeEach(() => {
  vi.mocked(createNotification).mockClear();
});

describe('notifyBrokenRecords', () => {
  it('AC-NOTI-01 a broken record creates one personal_record notification', async () => {
    await notifyBrokenRecords(admin, 'user-1', 'activity-1', ['longestDistance']);

    expect(createNotification).toHaveBeenCalledTimes(1);
    expect(createNotification).toHaveBeenCalledWith(admin, {
      userId: 'user-1',
      type: 'personal_record',
      title: '破個人紀錄了！',
      body: '這次運動打破了你的最長距離紀錄',
      link: '/history/activity-1',
    });
  });

  it('AC-NOTI-02 the notification links to the detail page of that activity', async () => {
    await notifyBrokenRecords(admin, 'user-1', 'abc-123', ['fastest5kRun']);

    expect(vi.mocked(createNotification).mock.calls[0]?.[1].link).toBe('/history/abc-123');
  });

  it('several records are named in a single notification', async () => {
    await notifyBrokenRecords(admin, 'user-1', 'activity-1', ['longestDistance', 'largestAscent']);

    expect(createNotification).toHaveBeenCalledTimes(1);
    expect(vi.mocked(createNotification).mock.calls[0]?.[1].body).toBe(
      '這次運動打破了你的最長距離、最大爬升紀錄',
    );
  });

  it('no broken record (including the first activity) creates nothing', async () => {
    await notifyBrokenRecords(admin, 'user-1', 'activity-1', []);

    expect(createNotification).not.toHaveBeenCalled();
  });

  it('a failure to create the notification does not throw', async () => {
    vi.mocked(createNotification).mockRejectedValueOnce(new Error('notify down'));

    await expect(
      notifyBrokenRecords(admin, 'user-1', 'activity-1', ['longestDistance']),
    ).resolves.toBeUndefined();
  });
});

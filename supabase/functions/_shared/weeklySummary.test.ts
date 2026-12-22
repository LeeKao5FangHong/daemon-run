// 每週摘要（FR-NOTI-06、07、notification.md「每週摘要」）。誰在這個小時要收摘要由資料庫函式決定，
// 見 supabase/tests/weeklySummary.test.ts；這裡測建立通知與信箱名額。
import { describe, expect, it } from 'vitest';

import type { NewNotification } from './notify.ts';
import {
  allocateEmailSlots,
  runWeeklySummaries,
  WEEKLY_SUMMARY_EMAIL_DAILY_LIMIT,
  type WeeklySummaryCandidate,
  type WeeklySummaryStore,
} from './weeklySummary.ts';

function candidate(userId: string, overrides: Partial<WeeklySummaryCandidate> = {}) {
  return {
    userId,
    weekStart: '2026-12-07',
    weekEnd: '2026-12-13',
    activityCount: 3,
    kcal: 900,
    movingSec: 150 * 60,
    newRecords: [],
    streakWeeks: 2,
    wantsEmail: true,
    ...overrides,
  } satisfies WeeklySummaryCandidate;
}

function fakeStore(candidates: WeeklySummaryCandidate[], emailsInLast24h = 0) {
  const created: NewNotification[] = [];
  const store: WeeklySummaryStore = {
    candidates: async () => candidates,
    emailsInLast24h: async () => emailsInLast24h,
    create: async (input) => {
      created.push(input);
      return `n${created.length}`;
    },
  };
  return { store, created };
}

describe('allocateEmailSlots', () => {
  it('AC-NOTI-14 with 68 sent and 5 wanting email, the first 2 (most recent sign-in) get email', () => {
    const ordered = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ userId: id, wantsEmail: true }));

    expect([...allocateEmailSlots(ordered, 68, 70)]).toEqual(['a', 'b']);
  });

  it('users who did not turn on email do not use a slot', () => {
    const ordered = [
      { userId: 'a', wantsEmail: false },
      { userId: 'b', wantsEmail: true },
      { userId: 'c', wantsEmail: true },
    ];

    expect([...allocateEmailSlots(ordered, 69, 70)]).toEqual(['b']);
  });

  it('the daily limit leaves 30 of the 100 daily emails for other mail', () => {
    expect(WEEKLY_SUMMARY_EMAIL_DAILY_LIMIT).toBe(70);
  });
});

describe('runWeeklySummaries', () => {
  it('creates one weekly summary per user with the trends link, a dedupe key per week, and the numbers', async () => {
    const { store, created } = fakeStore([candidate('u1', { newRecords: ['longestDistance'] })]);

    const result = await runWeeklySummaries(store, Date.parse('2026-12-14T00:00:00Z'));

    expect(result).toEqual({ created: 1, emailLimited: 0 });
    expect(created).toEqual([
      {
        userId: 'u1',
        type: 'weekly_summary',
        title: '每週摘要（12/07–12/13）',
        body: '上週運動 3 次・900 大卡・2 小時 30 分；新個人紀錄：最長距離；已連續運動 2 週，繼續保持！',
        link: '/trends',
        dedupeKey: 'weekly_summary:2026-12-07',
        payload: {
          weekStart: '2026-12-07',
          weekEnd: '2026-12-13',
          activityCount: 3,
          kcal: 900,
          movingSec: 9000,
          newRecords: ['longestDistance'],
          streakWeeks: 2,
        },
      },
    ]);
  });

  it('the summary text has no effort value', async () => {
    const { store, created } = fakeStore([candidate('u1')]);

    await runWeeklySummaries(store, Date.now());

    expect(created[0]?.body).not.toContain('努力');
    expect(JSON.stringify(created[0]?.payload)).not.toMatch(/effort/i);
  });

  it('AC-NOTI-14 users beyond the limit get the in-app summary only', async () => {
    const { store, created } = fakeStore(
      ['a', 'b', 'c', 'd', 'e'].map((id) => candidate(id)),
      68,
    );

    const result = await runWeeklySummaries(store, Date.now());

    expect(result).toEqual({ created: 5, emailLimited: 3 });
    expect(created.map((input) => input.channelsOverride)).toEqual([
      undefined,
      undefined,
      ['in_app'],
      ['in_app'],
      ['in_app'],
    ]);
  });

  it('a failure for one user does not stop the summaries of the others', async () => {
    const { store, created } = fakeStore(['a', 'b', 'c'].map((id) => candidate(id)));
    const create = store.create;
    store.create = async (input) => {
      if (input.userId === 'b') throw new Error('db down');
      return create(input);
    };

    const result = await runWeeklySummaries(store, Date.now());

    expect(result).toEqual({ created: 2, emailLimited: 0 });
    expect(created.map((input) => input.userId)).toEqual(['a', 'c']);
  });

  it('a summary that already exists for that week is not counted again', async () => {
    const { store } = fakeStore([candidate('u1')]);
    store.create = async () => null;

    expect(await runWeeklySummaries(store, Date.now())).toEqual({ created: 0, emailLimited: 0 });
  });
});

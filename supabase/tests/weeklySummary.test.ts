// 每週摘要的對象、數字與管道（FR-NOTI-04、06、07、AC-NOTI-04、AC-NOTI-13）。
// 共用專案上可能有別人的資料，斷言只看自己建立的帳號。
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  runWeeklySummaries,
  supabaseWeeklySummaryStore,
} from '../functions/_shared/weeklySummary.ts';
import { insertProfile, insertRecord } from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
// 2026-12-14（週一）00:00 UTC：台北是週一 08:00，倫敦是週一 00:00
const MONDAY_8AM_TAIPEI = Date.parse('2026-12-14T00:00:00Z');

let taipei: TestUser;
let london: TestUser;

beforeAll(async () => {
  taipei = await createTestUser();
  london = await createTestUser();
  await insertProfile(taipei.id);
  await insertProfile(london.id);
  await admin.from('profiles').update({ timezone: 'Europe/London' }).eq('id', london.id);
  for (const user of [taipei, london]) {
    await insertRecord(user.id, { localDate: '2026-12-08', elapsedSec: 1800, distanceM: 5000 });
    await insertRecord(user.id, { localDate: '2026-12-10', elapsedSec: 3600, distanceM: 9000 });
    // 本週的紀錄不算上週
    await insertRecord(user.id, { localDate: '2026-12-14', elapsedSec: 600, distanceM: 1000 });
  }
});

afterAll(async () => {
  await taipei?.cleanup();
  await london?.cleanup();
});

beforeEach(async () => {
  await admin.from('notifications').delete().in('user_id', [taipei.id, london.id]);
  await admin.from('notification_prefs').delete().in('user_id', [taipei.id, london.id]);
});

async function ownCandidates(at: number) {
  const candidates = await supabaseWeeklySummaryStore(admin).candidates(at);
  return candidates.filter((c) => c.userId === taipei.id || c.userId === london.id);
}

describe('weekly_summary_candidates', () => {
  it('only users whose local time is Monday 08:00 are summarized, with last week only', async () => {
    const candidates = await ownCandidates(MONDAY_8AM_TAIPEI);

    expect(candidates).toHaveLength(1);
    expect(candidates[0]).toMatchObject({
      userId: taipei.id,
      weekStart: '2026-12-07',
      weekEnd: '2026-12-13',
      activityCount: 2,
      movingSec: 5400,
      wantsEmail: false,
    });
    expect(candidates[0]!.kcal).toBeGreaterThan(0);
  });

  it('a user with no activity last week gets no summary', async () => {
    // 2026-12-21 08:00 台北：上週（12/14–12/20）只有 12/14 一筆，再下一週沒有紀錄
    const candidates = await ownCandidates(Date.parse('2026-12-28T00:00:00Z'));

    expect(candidates).toEqual([]);
  });

  it('wants email only when the email channel is turned on', async () => {
    await admin.from('notification_prefs').insert({
      user_id: taipei.id,
      quiet_start: '22:00',
      quiet_end: '08:00',
      type_prefs: { weekly_summary: { enabled: true, channels: ['in_app', 'email'] } },
    });

    expect((await ownCandidates(MONDAY_8AM_TAIPEI))[0]?.wantsEmail).toBe(true);
  });
});

async function ownSummaries() {
  const { data, error } = await admin
    .from('notifications')
    .select('type, channels, link, dedupe_key')
    .eq('user_id', taipei.id)
    .eq('type', 'weekly_summary');
  if (error) throw error;
  return data;
}

describe('runWeeklySummaries', () => {
  it('AC-NOTI-13 a user who never saved settings gets the summary in the app only', async () => {
    await runWeeklySummaries(supabaseWeeklySummaryStore(admin), MONDAY_8AM_TAIPEI);

    expect(await ownSummaries()).toEqual([
      {
        type: 'weekly_summary',
        channels: ['in_app'],
        link: '/trends',
        dedupe_key: 'weekly_summary:2026-12-07',
      },
    ]);
  });

  it('AC-NOTI-04 with email turned off, no email is queued and the in-app summary still arrives', async () => {
    await admin.from('notification_prefs').insert({
      user_id: taipei.id,
      quiet_start: '22:00',
      quiet_end: '08:00',
      type_prefs: { weekly_summary: { enabled: true, channels: ['in_app'] } },
    });

    await runWeeklySummaries(supabaseWeeklySummaryStore(admin), MONDAY_8AM_TAIPEI);

    expect((await ownSummaries()).map((row) => row.channels)).toEqual([['in_app']]);
  });

  it('running again in the same week does not create a second summary', async () => {
    const store = supabaseWeeklySummaryStore(admin);
    await runWeeklySummaries(store, MONDAY_8AM_TAIPEI);
    await admin
      .from('notifications')
      .update({ created_at: new Date(MONDAY_8AM_TAIPEI - 2 * 86_400_000).toISOString() })
      .eq('user_id', taipei.id);

    await runWeeklySummaries(store, MONDAY_8AM_TAIPEI);

    expect(await ownSummaries()).toHaveLength(1);
  });
});

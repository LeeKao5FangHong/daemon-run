// 每週摘要與一鍵退訂（#40 第二部分；notification.md「每週摘要」、FR-NOTI-06、07、NFR-NOTI-04，
// spec weekly-summary-notification）。直接呼叫 runWeeklySummary，信由 createTestDeps 記錄，不寄出。
//
// 驗證用專案是共用的，到期名單會包含其他帳號：測試帳號的時區設成 Pacific/Kiritimati（UTC+14），
// 並把「現在」設在那裡的週一 07:30。這時台北還是週日，其他測試帳號不會被選到。
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { runWeeklySummary } from '../functions/api/services/weeklySummary.ts';
import { callApi, createTestDeps, sentEmails } from './helpers/api.ts';
import { insertProfile, insertRecord } from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
const deps = createTestDeps();
const csrf = { 'X-Requested-With': 'daemon-run' };
const TIME_ZONE = 'Pacific/Kiritimati';
// Kiritimati 2026-11-30（一）07:30；上週是 11/23–11/29
const MONDAY_0730 = Date.parse('2026-11-29T17:30:00Z');
const LAST_WEEK = '2026-11-23';
const run = (now = MONDAY_0730) => runWeeklySummary(deps, { now, limit: 500, sendIntervalMs: 0 });

let user: TestUser;

beforeEach(async () => {
  user = await createTestUser();
  await insertProfile(user.id);
  const { error } = await admin.from('profiles').update({ timezone: TIME_ZONE }).eq('id', user.id);
  if (error) throw error;
  sentEmails.clear();
});

afterEach(async () => {
  await user?.cleanup();
});

/** 存一筆通知設定；quiet 為 null 表示沒有勿擾時段 */
async function savePrefs(channels: string[], quiet: [string, string] | null) {
  const { error } = await admin.from('notification_prefs').upsert({
    user_id: user.id,
    type_prefs: { weekly_summary: { enabled: true, channels } },
    quiet_start: quiet?.[0] ?? null,
    quiet_end: quiet?.[1] ?? null,
  });
  if (error) throw error;
}

async function summaries() {
  const { data, error } = await admin
    .from('notifications')
    .select('title, body, link, channels, scheduled_at')
    .eq('user_id', user.id)
    .eq('type', 'weekly_summary');
  if (error) throw error;
  return data;
}

/** 上週 4 次（11/23、24、26 各一次跑步，11/28 健走），前一週 2 次 */
async function seedWeeks() {
  await insertRecord(user.id, { localDate: '2026-11-16', distanceM: 5000 });
  await insertRecord(user.id, { localDate: '2026-11-18', distanceM: 5000 });
  await insertRecord(user.id, { localDate: LAST_WEEK, distanceM: 5000 });
  await insertRecord(user.id, { localDate: '2026-11-24', distanceM: 5000 });
  await insertRecord(user.id, { localDate: '2026-11-26', distanceM: 8200, elapsedSec: 3000 });
  await insertRecord(user.id, { type: 'walk', localDate: '2026-11-28', distanceM: 2000 });
}

describe('每週摘要', () => {
  it('AC-NOTI-13 上週有運動、沒有勿擾時段：週一 07:00 後信箱與通知中心都收到摘要', async () => {
    await savePrefs(['in_app', 'email'], null);
    await seedWeeks();

    await run();

    const notifications = await summaries();
    expect(notifications).toHaveLength(1);
    expect(notifications[0]).toMatchObject({
      title: '上週運動摘要',
      link: '/trends',
      channels: ['in_app', 'email'],
      scheduled_at: null,
    });
    expect(notifications[0]?.body).toContain('11/23–11/29 運動 4 次、20.2 公里');

    const mails = sentEmails.to(user.email, 'weekly_summary');
    expect(mails).toHaveLength(1);
    expect(mails[0]?.subject).toBe('上週運動摘要：運動 4 次、20.2 公里、2.3 小時');
    expect(mails[0]?.text).toContain('11/23（一）– 11/29（日）');
    expect(mails[0]?.text).toContain('比前一週多走了 10.2 公里');
  });

  it('同一週只產生一次', async () => {
    await savePrefs(['in_app', 'email'], null);
    await seedWeeks();
    await run();
    await run(MONDAY_0730 + 15 * 60_000);
    expect(await summaries()).toHaveLength(1);
    expect(sentEmails.to(user.email, 'weekly_summary')).toHaveLength(1);
  });

  it('週一 07:00 前不產生', async () => {
    await savePrefs(['in_app', 'email'], null);
    await seedWeeks();
    await run(MONDAY_0730 - 31 * 60_000);
    expect(await summaries()).toHaveLength(0);
  });

  it('AC-NOTI-14 上週沒有任何紀錄：不發每週摘要', async () => {
    await savePrefs(['in_app', 'email'], null);
    await insertRecord(user.id, { localDate: '2026-11-18', distanceM: 5000 });

    await run();

    expect(await summaries()).toHaveLength(0);
    expect(sentEmails.to(user.email)).toHaveLength(0);
  });

  it('AC-NOTI-04 關閉信箱：不寄信，App 內仍收到摘要', async () => {
    await savePrefs(['in_app'], null);
    await seedWeeks();

    await run();

    expect(await summaries()).toHaveLength(1);
    expect(sentEmails.to(user.email)).toHaveLength(0);
  });

  it('AC-NOTI-07 勿擾時段 22:00–08:00：摘要延到 08:00 發送', async () => {
    await savePrefs(['in_app', 'email'], ['22:00', '08:00']);
    await seedWeeks();

    await run();
    const notifications = await summaries();
    expect(notifications).toHaveLength(1);
    // Kiritimati 08:00 = UTC 18:00（前一天）
    expect(Date.parse(notifications[0]?.scheduled_at ?? '')).toBe(
      Date.parse('2026-11-29T18:00:00Z'),
    );
    expect(sentEmails.to(user.email)).toHaveLength(0);

    await run(Date.parse('2026-11-29T18:00:00Z'));
    expect(sentEmails.to(user.email, 'weekly_summary')).toHaveLength(1);
  });

  it('AC-NOTI-16 上週破了最長距離：信中列出新個人紀錄與距離', async () => {
    await savePrefs(['in_app', 'email'], null);
    await seedWeeks();

    await run();

    expect(sentEmails.to(user.email, 'weekly_summary')[0]?.text).toContain(
      '最長距離 8.2 公里（11/26 跑步）',
    );
  });
});

async function unsubscribeToken(): Promise<string> {
  await savePrefs(['in_app', 'email'], null);
  await seedWeeks();
  await run();
  const html = sentEmails.to(user.email, 'weekly_summary')[0]?.html ?? '';
  const token = /\/unsubscribe\?token=([^"&]+)/.exec(html)?.[1];
  if (!token) throw new Error('no unsubscribe link');
  return decodeURIComponent(token);
}

async function weeklyPref() {
  const { data, error } = await admin
    .from('notification_prefs')
    .select('type_prefs')
    .eq('user_id', user.id)
    .single();
  if (error) throw error;
  return (data.type_prefs as Record<string, unknown>).weekly_summary;
}

describe('一鍵退訂', () => {
  it('AC-NOTI-06 未登入點擊信中的退訂：顯示已退訂，每週摘要的信箱變為關閉', async () => {
    const token = await unsubscribeToken();

    const response = await callApi('POST /notifications/unsubscribe', {
      body: { token },
      headers: csrf,
    });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ maskedEmail: `t***@example.com` });
    expect(await weeklyPref()).toEqual({ enabled: true, channels: ['in_app'] });
  });

  it('AC-NOTI-15 再點同一個退訂連結：顯示連結已失效，設定不變', async () => {
    const token = await unsubscribeToken();
    await callApi('POST /notifications/unsubscribe', { body: { token }, headers: csrf });
    await savePrefs(['in_app', 'email'], null);

    const again = await callApi('POST /notifications/unsubscribe', {
      body: { token },
      headers: csrf,
    });

    expect(again.status).toBe(410);
    expect(again.body).toEqual({ error: { code: 'unsubscribe_link_invalid' } });
    expect(await weeklyPref()).toEqual({ enabled: true, channels: ['in_app', 'email'] });
  });

  it('NFR-NOTI-04 竄改過的連結無效', async () => {
    const token = await unsubscribeToken();
    const response = await callApi('POST /notifications/unsubscribe', {
      body: { token: `${token.slice(0, -2)}xx` },
      headers: csrf,
    });
    expect(response.status).toBe(410);
  });
});

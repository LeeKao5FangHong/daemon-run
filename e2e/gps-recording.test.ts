// GPS 即時紀錄（#82）的 E2E：定位權限、完整流程、閒置、12 小時上限、恢復與重送（#87）。
// 長時間的案例用 App 內建的 GPX 重播加 page.clock 快轉（e2e/helpers/replay.ts）。
import type { Page } from '@playwright/test';

import { zhTW } from '../src/locales/zh-TW.ts';
import { createAdminClient } from '../supabase/tests/helpers/testUser.ts';
import { expect, login, skipGuides, test } from './helpers/auth.ts';
import { coinBalanceOf } from './helpers/character.ts';
import { walkRoute } from './helpers/geolocation.ts';
import {
  advance,
  finishAndCreate,
  installClock,
  resumeClock,
  startReplayWorkout,
  tickUntilUrl,
  UPLOAD_WAIT,
} from './helpers/replay.ts';

const copy = zhTW.workout;
const MIN = 60_000;

type ActivityRow = {
  id: string;
  source: string;
  end_reason: string | null;
  started_at: string;
  ended_at: string;
  elapsed_sec: number;
  moving_sec: number;
  pauses: { from: number; to: number }[];
};

/** 這個帳號在後端的紀錄（不含已刪除），舊的在前 */
async function activitiesOf(userId: string): Promise<ActivityRow[]> {
  const { data, error } = await createAdminClient()
    .from('activities')
    .select('id, source, end_reason, started_at, ended_at, elapsed_sec, moving_sec, pauses')
    .eq('user_id', userId)
    .is('deleted_at', null)
    .order('started_at');
  if (error) throw error;
  return data as ActivityRow[];
}

/** 記下對 GPS 上傳端點送出的請求數 */
function countGpsUploads(page: Page) {
  const counter = { count: 0 };
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().includes('/activities/gps'))
      counter.count += 1;
  });
  return counter;
}

/** 手機暫存（IndexedDB）裡的紀錄筆數（src/features/record/store/indexedDbRecordingStore.ts） */
async function storedRecordings(page: Page): Promise<number> {
  return page.evaluate(async () => {
    // 資料庫還不存在時不要開：沒有版本號的 open 會建立空的資料庫，App 之後就不會建立資料表
    const databases = await indexedDB.databases();
    if (!databases.some((db) => db.name === 'daemon-run-recording')) return 0;
    // 在瀏覽器裡執行，不能搬到外層
    // oxlint-disable-next-line unicorn/consistent-function-scoping
    const done = <T>(request: IDBRequest<T>) =>
      new Promise<T>((resolve, reject) => {
        request.addEventListener('success', () => resolve(request.result));
        request.addEventListener('error', () => reject(request.error));
      });
    const db = await done(indexedDB.open('daemon-run-recording'));
    try {
      if (!Array.from(db.objectStoreNames).includes('recordings')) return 0;
      return await done(db.transaction('recordings').objectStore('recordings').count());
    } finally {
      db.close();
    }
  });
}

test.describe('定位權限', () => {
  test('AC-REC-09 拒絕定位權限時顯示開啟說明與「只計時」「改用手動輸入」', async ({
    page,
    testUser,
  }) => {
    // 沒有給權限：Playwright 會自動拒絕瀏覽器的定位請求
    await skipGuides(page, testUser.id);
    await login(page, testUser);
    await page.goto('/workout/gps?replay=off');

    await page.getByRole('button', { name: copy.allow }).click();

    await expect(page.getByRole('heading', { name: copy.deniedTitle })).toBeVisible();
    await expect(page.getByRole('button', { name: copy.timerOnly })).toBeVisible();
    await expect(page.getByRole('button', { name: copy.manualInput })).toBeVisible();
  });

  test('FR-REC-12 已允許定位時直接用瀏覽器的位置，訊號穩定後可以開始', async ({
    page,
    context,
    testUser,
  }) => {
    await skipGuides(page, testUser.id);
    await login(page, testUser);
    await walkRoute(context, [{ latitude: 25.0262, longitude: 121.5347, accuracy: 8 }]);

    await page.goto('/workout/gps?replay=off');

    await expect(page.getByText(copy.stableTitle)).toBeVisible();
    await page.getByRole('button', { name: copy.proceed }).click();
    await expect(page).toHaveURL(/\/workout\/select$/);
  });
});

test.describe('GPX 重播', () => {
  // 快轉 1 小時左右的案例：Chromium 約 3 分鐘，WebKit 約 5 分鐘
  test.describe.configure({ timeout: 10 * 60_000 });
  // 快轉時 requestAnimationFrame 每模擬 1 秒觸發約 60 次，角色動畫會讓 WebKit 慢約 30 倍；
  // 減少動態效果時角色停住（src/lib/motion.ts 的 prefersStillness），不影響要測的紀錄行為
  test.use({ reducedMotion: 'reduce' });

  test.beforeEach(async ({ page, testUser }) => {
    await installClock(page);
    await skipGuides(page, testUser.id);
    await login(page, testUser);
  });

  test('AC-REC-19 跑步暫停兩次後結束，結果、列表、詳情都看得到這筆並獲得荷包蛋', async ({
    page,
    testUser,
  }) => {
    await startReplayWorkout(page, 'sample-run');
    await advance(page, 5 * MIN);
    await page.getByRole('button', { name: copy.pause }).click();
    await expect(page.getByText(copy.paused, { exact: true })).toBeVisible();
    await advance(page, 2 * MIN);
    await page.getByRole('button', { name: copy.resume }).click();
    await advance(page, 5 * MIN);
    await page.getByRole('button', { name: copy.pause }).click();
    await advance(page, 2 * MIN);
    await page.getByRole('button', { name: copy.resume }).click();
    await advance(page, 2 * MIN);
    // 計時器不含暫停：5 + 5 + 2 = 12 分鐘。畫面每秒更新一次，暫停與繼續落在半秒時可能慢 1 秒
    await expect(page.getByRole('timer')).toHaveText(/^00:(11:5\d|12:)/);

    await finishAndCreate(page);

    // 運動滿 10 分鐘的獎勵（FR-COIN-01）
    await expect(page.getByText(copy.coins.reasons.activity)).toBeVisible();
    expect(await coinBalanceOf(testUser.id)).toBeGreaterThanOrEqual(10);
    const [activity] = await activitiesOf(testUser.id);
    expect(activity).toMatchObject({ source: 'web_gps', end_reason: 'manual' });
    expect(activity.pauses).toHaveLength(2);
    // 移動時間扣掉兩段暫停（各 2 分鐘）
    expect(activity.moving_sec).toBeGreaterThanOrEqual(12 * 60 - 5);
    expect(activity.moving_sec).toBeLessThan(13 * 60);

    await resumeClock(page);
    await page.goto('/history');
    await page
      .getByRole('link', { name: new RegExp(zhTW.activityType.run) })
      .first()
      .click();
    await expect(page).toHaveURL(new RegExp(`/history/${activity.id}$`));
  });

  test('AC-REC-16 停在原地 30 分鐘時詢問是否還在運動，紀錄繼續', async ({ page, testUser }) => {
    await startReplayWorkout(page, 'run-then-idle');
    // 跑 12 分鐘後停下，停滿 30 分鐘
    await advance(page, 43 * MIN);

    const dialog = page.getByRole('dialog', { name: copy.idleTitle });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: copy.stillMoving }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText(copy.recording, { exact: true })).toBeVisible();
    expect(await activitiesOf(testUser.id)).toHaveLength(0);
  });

  test('AC-REC-08 停在原地 60 分鐘時自動結束，結束時間為開始閒置的時間並上傳 idle_auto', async ({
    page,
    testUser,
  }) => {
    await startReplayWorkout(page, 'run-then-idle');
    await advance(page, 43 * MIN);
    await page.getByRole('button', { name: copy.stillMoving }).click();
    await advance(page, 31 * MIN);

    await expect(page.getByRole('heading', { name: copy.resultTitle })).toBeVisible(UPLOAD_WAIT);
    const [activity] = await activitiesOf(testUser.id);
    expect(activity.end_reason).toBe('idle_auto');
    // 閒置從第 12 分鐘開始（GPX 最後一個移動的點）
    const endedMin = (Date.parse(activity.ended_at) - Date.parse(activity.started_at)) / MIN;
    expect(endedMin).toBeGreaterThanOrEqual(11.5);
    expect(endedMin).toBeLessThanOrEqual(13);
  });

  test('AC-REC-25 持續紀錄滿 12 小時時自動結束並上傳 max_duration', async ({ page, testUser }) => {
    await startReplayWorkout(page, 'sample-run');
    await advance(page, MIN);

    // 一次跳過大段時間：每個計時器最多觸發一次，計時器下一次更新就會發現已滿 12 小時
    await page.clock.fastForward(12 * 60 * MIN);
    await advance(page, 5_000, 1_000);

    await expect(page.getByRole('heading', { name: copy.resultTitle })).toBeVisible(UPLOAD_WAIT);
    const [activity] = await activitiesOf(testUser.id);
    expect(activity.end_reason).toBe('max_duration');
    expect(activity.elapsed_sec).toBe(12 * 60 * 60);
  });

  test('FR-REC-11 超過 30 秒沒有定位點時提示訊號中斷，收到定位點後恢復', async ({ page }) => {
    await startReplayWorkout(page, 'signal-gap');
    await advance(page, 3 * MIN);
    await expect(page.getByText(copy.activeTitle)).toBeVisible();

    // 第 3 分鐘起 40 秒沒有定位點
    await advance(page, 35_000, 5_000);
    await expect(page.getByText(copy.lostTitle)).toBeVisible();

    await advance(page, 10_000, 5_000);
    await expect(page.getByText(copy.activeTitle)).toBeVisible();
  });

  test('AC-REC-05 GPS 紀錄中時速 80 km/h 的一段，詳情以超過上限標示', async ({
    page,
    testUser,
  }) => {
    await startReplayWorkout(page, 'over-speed');
    await advance(page, 13 * MIN);
    await finishAndCreate(page);

    const [activity] = await activitiesOf(testUser.id);
    await resumeClock(page);
    await page.goto(`/history/${activity.id}`);
    // 「未計入的區段」預設收合，展開後才看得到每一段
    await page
      .getByRole('region', { name: zhTW.detail.segments.title })
      .getByText(zhTW.detail.segments.title)
      .click();
    await expect(
      page.getByText(zhTW.detail.segments.overSpeed(zhTW.activityType.run)),
    ).toBeVisible();
  });

  test('AC-REC-07 放棄並確認後回到首頁，手機暫存刪除且沒有上傳', async ({ page, testUser }) => {
    const uploads = countGpsUploads(page);
    await startReplayWorkout(page, 'sample-run');
    await advance(page, 11 * MIN);

    await page.getByRole('button', { name: copy.finish }).click();
    await page.getByRole('dialog').getByRole('button', { name: copy.giveUpLink }).click();
    await page.getByRole('dialog').getByRole('button', { name: copy.giveUp, exact: true }).click();

    await tickUntilUrl(page, /\/$/);
    expect(await storedRecordings(page)).toBe(0);
    expect(uploads.count).toBe(0);
    expect(await activitiesOf(testUser.id)).toHaveLength(0);
  });

  test('AC-REC-17 紀錄 8 分鐘按結束，選「捨棄」後手機暫存刪除且沒有上傳', async ({
    page,
    testUser,
  }) => {
    const uploads = countGpsUploads(page);
    await startReplayWorkout(page, 'sample-run');
    await advance(page, 8 * MIN);

    await page.getByRole('button', { name: copy.finish }).click();
    const short = page.getByRole('dialog', { name: copy.shortTitle });
    await expect(short.getByRole('button', { name: copy.keepRecording })).toBeVisible();
    await short.getByRole('button', { name: copy.discard }).click();
    await page.getByRole('dialog').getByRole('button', { name: copy.giveUp, exact: true }).click();

    await tickUntilUrl(page, /\/$/);
    expect(await storedRecordings(page)).toBe(0);
    expect(uploads.count).toBe(0);
    expect(await activitiesOf(testUser.id)).toHaveLength(0);
  });

  test('AC-REC-27 紀錄中分頁被關閉，重新開啟 App 後恢復這筆紀錄', async ({ page, context }) => {
    await startReplayWorkout(page, 'sample-run');
    await advance(page, 3 * MIN);

    // 手機暫存在同一個瀏覽器（context）裡；關掉分頁再從首頁開啟
    await resumeClock(page);
    await page.close();
    const reopened = await context.newPage();
    await reopened.goto('/');

    // 啟動時發現紀錄中的暫存，導回計時頁並沿用開始時間（每 30 秒暫存，遺失不超過 30 秒）
    await expect(reopened).toHaveURL(/\/workout\/live\/run$/);
    await expect(reopened.getByText(copy.recording, { exact: true })).toBeVisible();
    await expect(reopened.getByRole('timer')).toHaveText(/^00:0[3-4]:/);
  });

  test('AC-REC-26 結束時沒有網路，恢復網路後重新開啟 App 自動重送且只有一筆', async ({
    page,
    context,
    testUser,
  }) => {
    await startReplayWorkout(page, 'sample-run');
    await advance(page, 11 * MIN);
    await page.getByRole('button', { name: copy.finish }).click();
    await page.getByRole('dialog').getByRole('button', { name: copy.settle }).click();
    await tickUntilUrl(page, /\/record\/new$/);

    // 沒有網路時按建立：請求等網路恢復才送（TanStack Query 的 networkMode: online），紀錄留在手機暫存
    await context.setOffline(true);
    await page.getByRole('button', { name: zhTW.record.create, exact: true }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: zhTW.record.create, exact: true })
      .click();
    expect(await storedRecordings(page)).toBe(1);
    expect(await activitiesOf(testUser.id)).toHaveLength(0);

    // 沒等到網路就關掉 App；恢復網路後重新開啟
    await resumeClock(page);
    await page.close();
    await context.setOffline(false);
    const reopened = await context.newPage();
    await reopened.goto('/');

    // 「有 1 筆紀錄尚未上傳」與「紀錄已上傳」都只短暫出現，改看結果：後端只有一筆，成功後才刪手機暫存
    await expect.poll(async () => (await activitiesOf(testUser.id)).length).toBe(1);
    await expect.poll(() => storedRecordings(reopened)).toBe(0);
  });
});

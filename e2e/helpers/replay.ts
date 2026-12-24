// GPS 即時紀錄的 E2E 輔助：App 內建的 GPX 重播（#82）加上 Playwright 的 page.clock 快轉。
//
// 不用網址的 speed 加速：計時器、訊號中斷、結果頁的時間用 Date.now()，閒置與移動時間用定位點的時間 t，
// 只加速重播會讓兩者對不上。改成重播固定 1 倍速，由 page.clock 接管瀏覽器時間，兩者一起前進。
import { expect, type Page } from '@playwright/test';

import { zhTW } from '../../src/locales/zh-TW.ts';

const copy = zhTW.workout;

type ActivityType = keyof typeof zhTW.activityType;

/** 上傳後等結果畫面：共用 dev 專案偶爾要 10 秒左右才回應，比預設的 10 秒長一些 */
export const UPLOAD_WAIT = { timeout: 30_000 };

/** src/features/record/geo/replay/ 裡的檔名（不含 .gpx） */
export type ReplayFile = 'sample-run' | 'run-then-idle' | 'signal-gap' | 'over-speed';

/**
 * 接管瀏覽器時間。要在打開 App 之前呼叫（例如登入前），之後的頁面都用假時間；
 * 在 startReplayWorkout 暫停之前，時間照常前進。
 */
export async function installClock(page: Page) {
  await page.clock.install();
}

/**
 * 把時間停在下一個整數毫秒，之後只由 advance 推進。
 * 照常前進的假時間會帶小數，定位點的時間 t 也會跟著帶小數，上傳時後端只收整數（epochMsSchema）
 */
async function pauseClock(page: Page) {
  // WebKit 偶爾在 pauseAt 之後仍回傳帶小數的時間（開始時間帶小數時，結束後換頁會被當成中途離開而跳出確認），
  // 確認頁面的時間真的停在整數才繼續
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(Math.ceil(now) + 1_000);
    // 停住前已排程的「照常前進」更新可能晚一點才套用，隔一段真實時間再看一次
    if (await isClockFrozen(page)) return;
  }
  throw new Error('無法讓頁面的時間停在整數毫秒');
}

/** 頁面的時間是整數，且隔一段真實時間後沒有改變 */
async function isClockFrozen(page: Page) {
  const first = await page.evaluate(() => Date.now());
  await page.waitForTimeout(300);
  const second = await page.evaluate(() => Date.now());
  return Number.isInteger(first) && first === second;
}

/**
 * 讓時間恢復照常前進。紀錄結束後要打開其他頁面（列表、詳情、重新開啟 App）前呼叫：
 * 時間停住時，頁面的載入畫面等不到計時器
 */
export async function resumeClock(page: Page) {
  await page.clock.resume();
}

/**
 * 把瀏覽器時間往前推 ms 毫秒，觸發這段時間內所有的計時器（重播送點、計時器每秒更新）。
 * 分段推進，讓 React 在每段之間有機會重新繪製與執行 effect（閒置、上限判斷在 effect 裡）；
 * 每段的成本大多在來回，段數越少越快
 */
export async function advance(page: Page, ms: number, stepMs = 5 * 60_000) {
  for (let left = ms; left > 0; left -= stepMs) {
    await page.clock.runFor(Math.min(stepMs, left));
  }
}

/**
 * 每次推進 stepMs，直到 isDone 成立（最多 maxMs）。時間停住時，下一個計時器要等 React 重新繪製後才排上，
 * 推進太快會跳過（WebKit 較常發生）；倒數、結束後換頁這類「點了之後要等一下」的步驟用這個
 */
export async function tickUntil(
  page: Page,
  isDone: () => Promise<boolean>,
  { stepMs = 500, maxMs = 30_000 } = {},
) {
  for (let spent = 0; spent <= maxMs; spent += stepMs) {
    if (await isDone()) return;
    await page.clock.runFor(stepMs);
  }
  throw new Error(`推進 ${maxMs} ms 後仍未達成條件`);
}

const isVisible = (page: Page, text: string) => () =>
  page
    .getByText(text, { exact: true })
    .isVisible()
    .catch(() => false);

/** 結束後會先存手機暫存再換頁；推進時間直到網址符合 */
export async function tickUntilUrl(page: Page, pattern: RegExp) {
  await tickUntil(page, async () => pattern.test(page.url()));
}

/**
 * 從定位頁開啟 GPX 重播，選運動、按開始並等倒數結束，停在「紀錄中」。
 * 需要先 installClock 並登入。
 */
export async function startReplayWorkout(page: Page, file: ReplayFile, type: ActivityType = 'run') {
  await page.goto(`/workout/gps?replay=${file}`);
  // 重播不經過瀏覽器的定位權限，按允許後直接收到 GPX 的第一點（精度 5 m）
  await page.getByRole('button', { name: copy.allow }).click();
  await expect(page.getByText(copy.stableTitle)).toBeVisible();
  await page.getByRole('button', { name: copy.proceed }).click();
  await page.getByRole('link', { name: zhTW.activityType[type], exact: false }).click();
  // 開始計時前才停住：太早停住時載入畫面等不到計時器；開始時間與定位點的時間都在這之後
  await expect(page.getByRole('button', { name: zhTW.home.start })).toBeVisible();
  await pauseClock(page);
  await page.getByRole('button', { name: zhTW.home.start }).click();
  // 倒數 3、2、1、START 各 1 秒
  await tickUntil(page, isVisible(page, copy.recording));
  // 開始時間在這時記下；若帶小數，結束後換頁會被當成中途離開，直接在這裡失敗比較好查
  const now = await page.evaluate(() => Date.now());
  if (!Number.isInteger(now)) throw new Error(`假時間帶小數（${now}），開始時間不可信`);
}

/** 紀錄中按「結束運動」→「結束並結算」，到建立紀錄頁按「建立」並確認，停在完成冒險畫面 */
export async function finishAndCreate(page: Page) {
  await page.getByRole('button', { name: copy.finish }).click();
  await page.getByRole('dialog').getByRole('button', { name: copy.settle }).click();
  await tickUntilUrl(page, /\/record\/new$/);
  await page.getByRole('button', { name: zhTW.record.create, exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: zhTW.record.create, exact: true })
    .click();
  await expect(page.getByRole('heading', { name: copy.resultTitle })).toBeVisible(UPLOAD_WAIT);
}

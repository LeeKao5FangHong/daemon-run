// 登入與測試帳號。帳號沿用 npm run test:db 的 createTestUser：每個測試建立自己的帳號，結束時刪除
import { test as base, expect, type Page } from '@playwright/test';

import { currentVersion, legalDocumentSchema, type LegalDocument } from '../../src/types/legal.ts';
import { insertProfile } from '../../supabase/tests/helpers/fixtures.ts';
import {
  createAdminClient,
  createTestUser,
  type TestUser,
} from '../../supabase/tests/helpers/testUser.ts';

/** 直接寫入同意紀錄（目前版本） */
async function insertConsents(userId: string, documents: readonly LegalDocument[]) {
  const { error } = await createAdminClient()
    .from('user_consents')
    .insert(
      documents.map((document) => ({
        user_id: userId,
        document,
        version: currentVersion(document),
      })),
    );
  if (error) throw error;
}

type Fixtures = {
  /** 測試帳號已同意的條款；預設全部，要測同意流程時用 test.use 改 */
  agreedDocuments: readonly LegalDocument[];
  testUser: TestUser;
};

/**
 * 已建立角色的測試帳號（profiles 一列：體重 60 kg、台北時區）；用到 testUser 的測試才會建立，測試結束後刪除。
 * 沒有角色資料時 AuthGuard 會導向 /register/profile（FR-AUTH-13），沒有同意紀錄時會先看到同意畫面
 * （FR-CONS-05），所以預設一併建立。兩者都隨帳號由外鍵連帶刪除。
 */
export const test = base.extend<Fixtures>({
  agreedDocuments: [legalDocumentSchema.options, { option: true }],
  // 第二個參數不叫 use，避免被當成 React Hook 檢查
  testUser: async ({ agreedDocuments }, provide) => {
    const user = await createTestUser();
    try {
      await insertProfile(user.id);
      if (agreedDocuments.length > 0) await insertConsents(user.id, agreedDocuments);
      await provide(user);
    } finally {
      await user.cleanup();
    }
  },
});

export { expect };

/**
 * 首頁、運動紀錄、目標設定的逐步導覽與「加入主畫面」提示會蓋住畫面（src/lib/tourStore.ts）。
 * 不是要測導覽的測試，在打開 App 前先標成看過
 */
export async function skipGuides(page: Page, userId: string) {
  await page.addInitScript((id) => {
    localStorage.setItem(`daemon-run:tour:v1:${id}`, JSON.stringify(['home', 'history', 'goal']));
    localStorage.setItem('addToHomeBannerDismissed', '1');
  }, userId);
}

/**
 * 登入憑證是 Secure Cookie（supabase/functions/api/session.ts）。Chromium 把 http://localhost 當成安全來源會收下，
 * Playwright 的 WebKit 不會，登入後就像沒登入。只在 WebKit、只對設定 Cookie 的 /api/v1/auth 回應拿掉 Secure，
 * 正式環境不受影響。不攔其他 API：每個被攔的請求都要繞到測試程式，快轉時大量輪詢會拖慢到逾時
 */
async function allowSecureCookieOnLocalhost(page: Page) {
  if (page.context().browser()?.browserType().name() !== 'webkit') return;
  await page.context().route('**/api/v1/auth/**', async (route) => {
    const response = await route.fetch();
    const headers = response.headers();
    // 多個 Set-Cookie 以換行相連（Playwright 的格式）
    if (headers['set-cookie'])
      headers['set-cookie'] = headers['set-cookie'].replace(/;\s*secure/gi, '');
    await route.fulfill({ response, headers });
  });
}

/** 從登入頁以信箱與密碼登入，等到離開登入頁 */
export async function login(page: Page, user: Pick<TestUser, 'email' | 'password'>) {
  await allowSecureCookieOnLocalhost(page);
  await page.goto('/login');
  await page.getByLabel('信箱').fill(user.email);
  await page.getByLabel('密碼', { exact: true }).fill(user.password);
  // 機器人驗證（Turnstile 測試 site key）要幾秒才有結果，還沒有時按登入會被要求重新驗證（NFR-AUTH-07）
  await expect(page.locator('input[name="cf-turnstile-response"]')).not.toHaveValue('', {
    timeout: 30_000,
  });
  // exact：登入頁另有「使用 Google 登入」按鈕（#96）
  await page.getByRole('button', { name: '登入', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login$/);
}

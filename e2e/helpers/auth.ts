// 登入與測試帳號。帳號沿用 npm run test:db 的 createTestUser：每個測試建立自己的帳號，結束時刪除
import { test as base, expect, type Page } from '@playwright/test';

import { insertProfile } from '../../supabase/tests/helpers/fixtures.ts';
import { createTestUser, type TestUser } from '../../supabase/tests/helpers/testUser.ts';

/**
 * 已建立角色的測試帳號（profiles 一列：體重 60 kg、台北時區）；用到 testUser 的測試才會建立，測試結束後刪除。
 * 沒有角色資料時 AuthGuard 會導向 /register/profile（FR-AUTH-13），所以預設一併建立。
 * profiles 隨帳號由外鍵連帶刪除。
 */
export const test = base.extend<{ testUser: TestUser }>({
  // Playwright 的 fixture 第一個參數必須是解構（不能用 _）；第二個參數不叫 use，避免被當成 React Hook 檢查
  // oxlint-disable-next-line no-empty-pattern
  testUser: async ({}, provide) => {
    const user = await createTestUser();
    try {
      await insertProfile(user.id);
      await provide(user);
    } finally {
      await user.cleanup();
    }
  },
});

export { expect };

/** 從登入頁以信箱與密碼登入，等到離開登入頁 */
export async function login(page: Page, user: Pick<TestUser, 'email' | 'password'>) {
  await page.goto('/login');
  await page.getByLabel('信箱').fill(user.email);
  await page.getByLabel('密碼', { exact: true }).fill(user.password);
  // exact：登入頁另有「使用 Google 登入」按鈕（#96）
  await page.getByRole('button', { name: '登入', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login$/);
}

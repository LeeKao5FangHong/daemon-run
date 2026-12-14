// 冒煙測試：確認 E2E 環境（開發伺服器、/api 轉發、測試帳號）都接得上
import { expect, login, test } from './helpers/auth.ts';

test('AC-AUTH-07 以正確帳密登入後進入首頁', async ({ page, testUser }) => {
  await login(page, testUser);

  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: '開始運動' })).toBeVisible();
});

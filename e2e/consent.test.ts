// 條款同意（#286）：既有帳號補同意，以及瀏覽器已允許定位時仍先問定位資料同意
import { zhTW } from '../src/locales/zh-TW.ts';
import { createAdminClient } from '../supabase/tests/helpers/testUser.ts';
import { expect, login, skipGuides, test } from './helpers/auth.ts';
import { walkRoute } from './helpers/geolocation.ts';

const text = zhTW.legal;

async function agreedOf(userId: string): Promise<string[]> {
  const { data, error } = await createAdminClient()
    .from('user_consents')
    .select('document')
    .eq('user_id', userId)
    .order('document');
  if (error) throw error;
  return data.map((row) => row.document as string);
}

test.describe('沒有同意紀錄的既有帳號', () => {
  test.use({ agreedDocuments: [] });

  test('AC-CONS-04、AC-CONS-05 勾選兩份條款後進入 App，重新整理不再問', async ({
    page,
    testUser,
  }) => {
    await skipGuides(page, testUser.id);
    await login(page, testUser);

    const submit = page.getByRole('button', { name: text.agreeAndContinue });
    await expect(page.getByRole('heading', { name: text.consentTitle })).toBeVisible();
    await expect(submit).toBeDisabled();
    await page.getByRole('checkbox', { name: text.agreeTo(text.names.privacy) }).check();
    await expect(submit).toBeDisabled();
    await page.getByRole('checkbox', { name: text.agreeTo(text.names.terms) }).check();
    await submit.click();

    const start = page.getByRole('link', { name: '開始運動' });
    // 首頁要等好幾個 API；本機的 Edge Function 冷啟動時較慢
    await expect(start).toBeVisible({ timeout: 30_000 });
    expect(await agreedOf(testUser.id)).toEqual(['privacy', 'terms']);

    await page.reload();
    await expect(start).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('heading', { name: text.consentTitle })).toBeHidden();
  });
});

test.describe('還沒同意定位資料說明', () => {
  test.use({ agreedDocuments: ['privacy', 'terms'] });

  test('AC-REC-34 瀏覽器已允許定位時仍先跳出同意彈窗，同意後才定位', async ({
    page,
    context,
    testUser,
  }) => {
    await skipGuides(page, testUser.id);
    // 記下頁面有沒有讀過定位
    await page.addInitScript(() => {
      const original = navigator.geolocation.watchPosition.bind(navigator.geolocation);
      navigator.geolocation.watchPosition = (...args) => {
        document.documentElement.dataset.watched = 'true';
        return original(...args);
      };
    });
    await login(page, testUser);
    // 登入後才設定位置：太早設定時，之後開的頁面收不到定位點
    await walkRoute(context, [{ latitude: 25.0339, longitude: 121.5645, accuracy: 10 }]);

    await page.goto('/workout/gps?replay=off');
    await page.getByRole('button', { name: zhTW.workout.allow }).click();
    const dialog = page.getByRole('dialog', { name: text.names.location });
    await expect(dialog.getByRole('heading', { name: '什麼時候讀取' })).toBeVisible();
    await expect(page.locator('html')).not.toHaveAttribute('data-watched');

    await dialog.getByRole('button', { name: text.agree, exact: true }).click();
    await expect(page.getByText(zhTW.workout.stableTitle)).toBeVisible();
    expect(await agreedOf(testUser.id)).toEqual(['location', 'privacy', 'terms']);
  });
});

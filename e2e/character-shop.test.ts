// 角色系統（#138、#142）的 E2E：衣櫃換裝存到後端、商店用荷包蛋購買（#87）。
// 角色系統是第二階段，不在 MVP；鹹酥雞購買要等金流（#216），這裡不測（AC-SHOP-07、10～13）。
import type { Page } from '@playwright/test';

import { zhTW } from '../src/locales/zh-TW.ts';
import { createAdminClient } from '../supabase/tests/helpers/testUser.ts';
import { expect, login, skipGuides, test } from './helpers/auth.ts';
import {
  coinBalanceOf,
  lookOf,
  ownedAccessoriesOf,
  ownItems,
  setCoins,
} from './helpers/character.ts';

const text = zhTW.character;
const shop = zhTW.shop;

// 衣櫃的造型預覽（頁首另有一個已儲存造型的頭像，不能用它判斷試穿）
const mascot = (page: Page) =>
  page.getByRole('region', { name: text.wardrobe.previewLabel }).getByTestId('mascot');
const panel = (page: Page) => page.getByRole('tabpanel');

async function openTab(page: Page, name: string) {
  await page.getByRole('tab', { name: new RegExp(`^${name}`) }).click();
}

/** 這個帳號的購買流水筆數 */
async function purchaseCountOf(userId: string): Promise<number> {
  const { count, error } = await createAdminClient()
    .from('wallet_ledger')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('reason', 'item_purchase');
  if (error) throw error;
  return count ?? 0;
}

test.beforeEach(async ({ page, testUser }) => {
  await skipGuides(page, testUser.id);
});

test.describe('角色衣櫃', () => {
  test('AC-CHAR-02、03 換顏色並同時戴帽子與面飾，儲存後重新整理仍是同一個造型', async ({
    page,
    testUser,
  }) => {
    await ownItems(testUser.id, { accessories: ['cap', 'round-glasses'], colors: ['sky'] });
    await login(page, testUser);
    await page.goto('/character/wardrobe');

    await openTab(page, text.wardrobe.tabs.color);
    await panel(page)
      .getByRole('button', { name: /天空藍/ })
      .click();
    await openTab(page, text.wardrobe.tabs.hat);
    await panel(page)
      .getByRole('button', { name: /棒球帽/ })
      .click();
    await openTab(page, text.wardrobe.tabs.face);
    await panel(page)
      .getByRole('button', { name: /圓框眼鏡/ })
      .click();
    await page.getByRole('button', { name: text.wardrobe.save }).click();
    await expect(page.getByText(text.wardrobe.saved)).toBeVisible();

    expect(await lookOf(testUser.id)).toEqual({
      color_id: 'sky',
      face_id: 'round-glasses',
      hat_id: 'cap',
      accessory_id: null,
    });
    await page.reload();
    await expect(mascot(page)).toHaveAttribute('data-color', '#BFE3FC');
    await expect(mascot(page)).toHaveAttribute('data-hat', 'cap');
    await expect(mascot(page)).toHaveAttribute('data-face', 'round-glasses');
  });

  test('AC-CHAR-04、05 同一類換另一件會取代，選「不佩戴」可取下', async ({ page, testUser }) => {
    await ownItems(testUser.id, { accessories: ['cap', 'headband'] });
    await login(page, testUser);
    await page.goto('/character/wardrobe');
    await openTab(page, text.wardrobe.tabs.hat);

    await panel(page)
      .getByRole('button', { name: /棒球帽/ })
      .click();
    await panel(page)
      .getByRole('button', { name: /運動頭帶/ })
      .click();
    await expect(mascot(page)).toHaveAttribute('data-hat', 'headband');
    await page.getByRole('button', { name: text.wardrobe.save }).click();
    await expect(page.getByText(text.wardrobe.saved)).toBeVisible();
    expect((await lookOf(testUser.id))?.hat_id).toBe('headband');

    await panel(page)
      .getByRole('button', { name: new RegExp(text.notWearing) })
      .click();
    await expect(mascot(page)).toHaveAttribute('data-hat', '');
    await page.getByRole('button', { name: text.wardrobe.save }).click();
    await expect.poll(async () => (await lookOf(testUser.id))?.hat_id).toBeNull();
  });
});

test.describe('商店', () => {
  test('AC-SHOP-02 類別篩選「帽子」只顯示帽子', async ({ page, testUser }) => {
    await login(page, testUser);
    await page.goto('/shop');
    await expect(page.getByText('圓框眼鏡')).toBeVisible();

    await page.getByRole('button', { name: shop.filters.hat }).click();

    await expect(page.getByText('棒球帽')).toBeVisible();
    await expect(page.getByText('圓框眼鏡')).toBeHidden();
  });

  test('AC-SHOP-04 荷包蛋 1,280 確認購買 90 的棒球帽後扣款、變成已擁有，衣櫃可以穿戴', async ({
    page,
    testUser,
  }) => {
    await setCoins(testUser.id, 1280);
    await login(page, testUser);
    await page.goto('/shop');

    await page.getByRole('button', { name: '購買 棒球帽' }).click();
    const detail = page.getByRole('dialog', { name: '棒球帽' });
    await detail.getByRole('button', { name: shop.confirm.buy }).click();
    const confirm = page.getByRole('dialog', { name: shop.confirm.title });
    await expect(confirm).toContainText('1,190');
    await confirm.getByRole('button', { name: shop.confirm.confirm }).click();

    await expect(page.getByText(shop.success.title)).toBeVisible();
    await expect(page.getByRole('button', { name: '購買 棒球帽' })).toBeHidden();
    expect(await coinBalanceOf(testUser.id)).toBe(1190);
    expect(await ownedAccessoriesOf(testUser.id)).toEqual(['cap']);

    await page.goto('/character/wardrobe');
    await openTab(page, text.wardrobe.tabs.hat);
    await panel(page)
      .getByRole('button', { name: /棒球帽/ })
      .click();
    await expect(mascot(page)).toHaveAttribute('data-hat', 'cap');
    await expect(page.getByRole('button', { name: text.wardrobe.save })).toBeEnabled();
  });

  test('AC-SHOP-06 荷包蛋 50 買 90 的圓框眼鏡時顯示差額且不能購買', async ({ page, testUser }) => {
    await setCoins(testUser.id, 50);
    await login(page, testUser);
    await page.goto('/shop');

    await page.getByRole('button', { name: '購買 圓框眼鏡' }).click();
    const detail = page.getByRole('dialog', { name: '圓框眼鏡' });

    await expect(detail.getByRole('alert')).toHaveText(shop.confirm.shortfall(40));
    await expect(detail.getByRole('button', { name: shop.confirm.buy })).toBeDisabled();
    expect(await coinBalanceOf(testUser.id)).toBe(50);
  });

  test('AC-SHOP-08 在確認視窗連按兩次確認只扣款一次', async ({ page, testUser }) => {
    await setCoins(testUser.id, 1280);
    await login(page, testUser);
    await page.goto('/shop');

    await page.getByRole('button', { name: '購買 棒球帽' }).click();
    await page
      .getByRole('dialog', { name: '棒球帽' })
      .getByRole('button', { name: shop.confirm.buy })
      .click();
    await page
      .getByRole('dialog', { name: shop.confirm.title })
      .getByRole('button', { name: shop.confirm.confirm })
      .dblclick();

    await expect(page.getByText(shop.success.title)).toBeVisible();
    expect(await coinBalanceOf(testUser.id)).toBe(1190);
    expect(await purchaseCountOf(testUser.id)).toBe(1);
  });
});

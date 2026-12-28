// App 內購買鹹酥雞（#241 PoC）：App 版的購買鹹酥雞分頁走 App 商店（目前是測試商店），不導向綠界。
// 規格還沒有這段的 AC（#238 待補），測試名稱標 PoC
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/apiError';
import { dismissToast, getToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { shopApi } from '../api';
import { resetSampleCharacter } from '../api.sample';
import { addPendingReceipt, readPendingReceipts } from '../appStore';
import { ShopPage } from './ShopPage';

const isNative = vi.hoisted(() => ({ value: true }));
vi.mock('@/lib/platform', () => ({
  isNativeApp: () => isNative.value,
  isAndroidApp: () => isNative.value,
  hasNativePlugin: () => false,
}));

const shop = zhTW.shop;
const BUY_BUTTON = /^購買 \d+ 個鹹酥雞$/;

function renderShop() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/shop?tab=gem']}>
        <Routes>
          <Route path="/shop" element={<ShopPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function buyFirstPack() {
  const user = userEvent.setup();
  renderShop();
  await user.click((await screen.findAllByRole('button', { name: BUY_BUTTON }))[0]!);
  await user.click(await screen.findByRole('button', { name: shop.gem.confirm.confirm }));
  return user;
}

beforeEach(() => {
  isNative.value = true;
  localStorage.clear();
  dismissToast();
  resetSampleCharacter({ wallet: { coinBalance: 50, gemBalance: 12 } });
});

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

describe('App 內購買鹹酥雞（#241 PoC）', () => {
  it('App 版顯示 App 商店的 30、50、100、150、300 個與測試商店的說明', async () => {
    renderShop();

    const buttons = await screen.findAllByRole('button', { name: BUY_BUTTON });
    expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual(
      [30, 50, 100, 150, 300].map((gems) => `${shop.gem.buy} ${shop.gem.pack(gems)}`),
    );
    expect(screen.getByText(shop.gem.appStore.testNote)).toBeInTheDocument();
    expect(screen.queryByText(shop.gem.placeholderNote)).not.toBeInTheDocument();
  });

  it('網頁版仍是原本的分頁，不走 App 商店', async () => {
    isNative.value = false;
    renderShop();

    expect(await screen.findAllByRole('button', { name: BUY_BUTTON })).toHaveLength(4);
    expect(screen.queryByText(shop.gem.appStore.testNote)).not.toBeInTheDocument();
  });

  it('確認購買 30 個：送出測試商店的憑證，鹹酥雞 12 → 42，手機上不留憑證', async () => {
    const redeem = vi.spyOn(shopApi, 'redeemAppStorePurchase');

    await buyFirstPack();

    await waitFor(() => expect(getToast()).toBe(shop.success.title));
    expect(redeem).toHaveBeenCalledWith({
      store: 'test',
      productId: 'gems_30',
      purchaseToken: expect.stringMatching(/^test_[0-9a-f-]{36}$/),
    });
    expect((await shopApi.getWallet()).gemBalance).toBe(42);
    expect(readPendingReceipts()).toEqual([]);
  });

  it('按取消：不付款也不入帳', async () => {
    const user = userEvent.setup();
    const redeem = vi.spyOn(shopApi, 'redeemAppStorePurchase');
    renderShop();

    await user.click((await screen.findAllByRole('button', { name: BUY_BUTTON }))[0]!);
    await user.click(await screen.findByRole('button', { name: shop.gem.confirm.cancel }));

    expect(redeem).not.toHaveBeenCalled();
    expect((await shopApi.getWallet()).gemBalance).toBe(12);
  });

  it('付款完成但送後端失敗：說明還沒入帳、不能再按確認；重新打開商店後自動補入帳', async () => {
    vi.spyOn(shopApi, 'redeemAppStorePurchase').mockRejectedValueOnce(new ApiError(0, 'network'));

    await buyFirstPack();

    expect(await screen.findByRole('alert')).toHaveTextContent(shop.gem.appStore.creditPending);
    expect(screen.getByRole('button', { name: shop.gem.confirm.confirm })).toBeDisabled();
    expect(readPendingReceipts()).toHaveLength(1);
    expect((await shopApi.getWallet()).gemBalance).toBe(12);

    cleanup();
    renderShop();

    await waitFor(() => expect(getToast()).toBe(shop.gem.appStore.recovered(30)));
    expect((await shopApi.getWallet()).gemBalance).toBe(42);
    expect(readPendingReceipts()).toEqual([]);
  });

  it('後端不接受測試商店（正式環境）：說明不能購買，憑證刪掉不再重送', async () => {
    vi.spyOn(shopApi, 'redeemAppStorePurchase').mockRejectedValue(
      new ApiError(422, 'store_unavailable'),
    );

    await buyFirstPack();

    expect(await screen.findByRole('alert')).toHaveTextContent(shop.gem.appStore.unavailable);
    expect(readPendingReceipts()).toEqual([]);
  });

  it('同一個憑證補送兩次只入帳一次', async () => {
    const receipt = {
      store: 'test' as const,
      productId: 'gems_50',
      purchaseToken: 'test_11111111-1111-4111-8111-111111111111',
    };
    await shopApi.redeemAppStorePurchase(receipt);
    addPendingReceipt(receipt);

    renderShop();

    await waitFor(() => expect(readPendingReceipts()).toEqual([]));
    expect((await shopApi.getWallet()).gemBalance).toBe(62);
    // 已經入帳過的不算補入帳，不提示
    expect(getToast()).not.toBe(shop.gem.appStore.recovered(50));
  });
});

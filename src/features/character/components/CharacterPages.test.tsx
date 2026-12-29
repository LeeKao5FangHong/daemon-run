import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DialogFrameContext } from '@/components/dialogFrame';
import { ApiError } from '@/lib/apiError';
import { dismissToast, getToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { characterApi, shopApi } from '../api';
import { resetSampleCharacter } from '../api.sample';
import { markOutfitNew, resetNewOutfits } from '../newOutfitStore';
import { HomeCharacterButton } from './HomeCharacterButton';
import { MyCharacterPage } from './MyCharacterPage';
import { ShopPage } from './ShopPage';
import { WardrobePage } from './WardrobePage';

const text = zhTW.character;
const shop = zhTW.shop;

function Where() {
  const location = useLocation();
  return <p data-testid="where">{location.pathname + location.search}</p>;
}

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/" element={<HomeCharacterButton />} />
          <Route path="/character" element={<MyCharacterPage />} />
          <Route path="/character/wardrobe" element={<WardrobePage />} />
          <Route path="/shop" element={<ShopPage />} />
        </Routes>
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetSampleCharacter();
  resetNewOutfits();
});

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

const mascotOf = () => screen.getAllByTestId('mascot')[0];

describe('我的角色', () => {
  it('AC-CHAR-01：首頁大按鈕進入「我的角色」', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await user.click(screen.getByRole('link', { name: new RegExp(text.homeButton) }));
    expect(await screen.findByRole('button', { name: text.openWardrobe })).toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent('/character');
  });

  it('AC-CHAR-02：新使用者是草綠色、不佩戴任何配件', async () => {
    renderAt('/character');
    expect(await screen.findByRole('button', { name: text.openWardrobe })).toBeInTheDocument();
    expect(mascotOf()).toHaveAttribute('data-hat', '');
    expect(mascotOf()).toHaveAttribute('data-face', '');
    expect(mascotOf()).toHaveAttribute('data-accessory', '');
  });

  it('AC-CHAR-01：「我的角色」的上一頁固定是首頁，從衣櫃回來也一樣', async () => {
    const user = userEvent.setup();
    renderAt('/character');
    await user.click(await screen.findByRole('button', { name: text.openWardrobe }));
    await user.click(await screen.findByRole('button', { name: '返回' }));
    await screen.findByRole('button', { name: text.openWardrobe });
    await user.click(screen.getByRole('button', { name: '返回' }));
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/);
  });

  it('AC-CHAR-08：電腦版視窗裡的商店入口可前往商店', async () => {
    const user = userEvent.setup();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/character']}>
          <DialogFrameContext value={{ onClose: () => {}, closeLabel: '關閉' }}>
            <Routes>
              <Route path="/character" element={<MyCharacterPage />} />
              <Route path="/shop" element={<div />} />
            </Routes>
          </DialogFrameContext>
          <Where />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await user.click(await screen.findByRole('link', { name: text.shopEntry }));
    expect(screen.getByTestId('where')).toHaveTextContent('/shop');
  });
});

describe('角色衣櫃', () => {
  const openTab = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
    // 分頁有新服裝時名稱後面多一句「有新服裝」，所以用開頭比對
    await user.click(await screen.findByRole('tab', { name: new RegExp(`^${name}`) }));
  };

  it('AC-CHAR-06：已擁有的排在前面、未解鎖的在最後，「不佩戴」永遠是第一格', async () => {
    const user = userEvent.setup();
    renderAt('/character/wardrobe');
    await openTab(user, text.wardrobe.tabs.hat);
    const cards = await within(screen.getByRole('tabpanel')).findAllByRole('button');
    expect(cards[0]).toHaveTextContent(text.notWearing);
    const isOwned = cards.slice(1).map((card) => /已擁有|使用中/.test(card.textContent ?? ''));
    expect(isOwned).toContain(false);
    // 第一個沒擁有的之後不可以再出現已擁有的
    expect(isOwned.slice(isOwned.indexOf(false)).some(Boolean)).toBe(false);
  });

  const tabOf = (name: string) => screen.getByRole('tab', { name: new RegExp(`^${name}`) });
  const hasMark = (name: string) => within(tabOf(name)).queryByText(text.hasNewOutfit) !== null;
  const inPanel = () => within(screen.getByRole('tabpanel'));

  it('AC-CHAR-06：看過有新品的分類後切到別的分類，只清掉那一類的提示', async () => {
    const user = userEvent.setup();
    markOutfitNew('sunglasses');
    markOutfitNew('cap');
    renderAt('/character/wardrobe');
    await screen.findByRole('tablist');
    expect(hasMark(text.wardrobe.tabs.face)).toBe(true);
    expect(hasMark(text.wardrobe.tabs.hat)).toBe(true);
    await openTab(user, text.wardrobe.tabs.face);
    const card = await inPanel().findByRole('button', { name: /墨鏡/ });
    expect(within(card).getByText(text.newOutfit)).toBeInTheDocument();
    // 還在這一類時提示保留
    expect(hasMark(text.wardrobe.tabs.face)).toBe(true);
    await openTab(user, text.wardrobe.tabs.hat);
    await waitFor(() => expect(hasMark(text.wardrobe.tabs.face)).toBe(false));
    expect(hasMark(text.wardrobe.tabs.hat)).toBe(true);
    // 重進不復現
    await openTab(user, text.wardrobe.tabs.face);
    expect(inPanel().queryByText(text.newOutfit)).toBeNull();
  });

  it('AC-CHAR-06：看過有新品的分類後直接返回上一頁，提示清掉且重進不復現', async () => {
    const user = userEvent.setup();
    markOutfitNew('sunglasses');
    renderAt('/character/wardrobe');
    await openTab(user, text.wardrobe.tabs.face);
    await inPanel().findByRole('button', { name: /墨鏡/ });
    await user.click(screen.getByRole('button', { name: '返回' }));
    await waitFor(() => expect(screen.queryByRole('tablist')).toBeNull());
    cleanup();
    renderAt('/character/wardrobe');
    await screen.findByRole('tablist');
    expect(screen.queryByText(text.hasNewOutfit)).toBeNull();
  });

  it('AC-CHAR-06：點了有新品提示的物品後改點另一件，前一件的提示立刻消失', async () => {
    const user = userEvent.setup();
    resetSampleCharacter({ ownedAccessoryIds: ['cap', 'headband'] });
    markOutfitNew('cap');
    markOutfitNew('headband');
    renderAt('/character/wardrobe');
    await openTab(user, text.wardrobe.tabs.hat);
    const cap = await inPanel().findByRole('button', { name: /棒球帽/ });
    const headband = inPanel().getByRole('button', { name: /運動頭帶/ });
    await user.click(cap);
    expect(within(cap).getByText(text.newOutfit)).toBeInTheDocument();
    await user.click(headband);
    expect(within(cap).queryByText(text.newOutfit)).toBeNull();
    expect(within(headband).getByText(text.newOutfit)).toBeInTheDocument();
    expect(hasMark(text.wardrobe.tabs.hat)).toBe(true);
    // 改點「不佩戴」也一樣；這一類沒有新品後分頁的提示消失
    await user.click(inPanel().getByRole('button', { name: new RegExp(text.notWearing) }));
    expect(inPanel().queryByText(text.newOutfit)).toBeNull();
    expect(hasMark(text.wardrobe.tabs.hat)).toBe(false);
  });

  it('AC-CHAR-01：首頁的新服裝提示，看過那一類之後離開衣櫃才消失', async () => {
    const user = userEvent.setup();
    markOutfitNew('sunglasses');
    renderAt('/');
    expect(screen.getByText(text.hasNewOutfit)).toBeInTheDocument();
    cleanup();
    // 只看過預設的顏色分類，面飾的新品還在
    renderAt('/character/wardrobe');
    await screen.findByRole('tablist');
    cleanup();
    renderAt('/');
    expect(screen.getByText(text.hasNewOutfit)).toBeInTheDocument();
    cleanup();
    renderAt('/character/wardrobe');
    await openTab(user, text.wardrobe.tabs.face);
    await inPanel().findByRole('button', { name: /墨鏡/ });
    cleanup();
    renderAt('/');
    await waitFor(() => expect(screen.queryByText(text.hasNewOutfit)).toBeNull());
  });

  it('AC-CHAR-02：換顏色後預覽立即更新，儲存後記到後端', async () => {
    const user = userEvent.setup();
    const save = vi.spyOn(characterApi, 'saveLook');
    renderAt('/character/wardrobe');
    await openTab(user, text.wardrobe.tabs.color);
    await user.click(await screen.findByRole('button', { name: /陽光黃/ }));
    expect(mascotOf()).toHaveAttribute('data-color', '#FFEFA3');
    await user.click(screen.getByRole('button', { name: text.wardrobe.save }));
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith(expect.objectContaining({ colorId: 'sun' })),
    );
    // 儲存成功用小提示，不在畫面上常駐「已儲存」
    await waitFor(() => expect(getToast()).toBe(text.wardrobe.saved));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('AC-CHAR-02：未擁有的顏色點了不會選取，顯示免費獲得的條件與價格（不顯示進度）', async () => {
    const user = userEvent.setup();
    renderAt('/character/wardrobe');
    await openTab(user, text.wardrobe.tabs.color);
    const locked = await screen.findByRole('button', { name: /天空藍/ });
    await user.click(locked);
    expect(locked).toHaveAttribute('aria-pressed', 'false');
    const detail = screen.getByRole('status');
    expect(detail).toHaveTextContent('累積運動 10 次免費獲得');
    expect(detail).toHaveTextContent('300 荷包蛋');
    expect(detail).not.toHaveTextContent('/ 10');
    expect(screen.getByRole('button', { name: text.wardrobe.save })).toBeDisabled();
  });

  it('FR-COIN-10：衣櫃的「購買」前往商店並直接打開那個顏色的購買視窗，買完變成已擁有', async () => {
    const user = userEvent.setup();
    dismissToast();
    renderAt('/character/wardrobe');
    await openTab(user, text.wardrobe.tabs.color);
    await user.click(await screen.findByRole('button', { name: /天空藍/ }));
    await user.click(screen.getByRole('link', { name: text.wardrobe.buyColor('天空藍') }));

    expect(screen.getByTestId('where')).toHaveTextContent('/shop');
    const detail = await screen.findByRole('dialog', { name: '天空藍' });
    expect(detail).toHaveTextContent('累積運動 10 次');
    await user.click(within(detail).getByRole('button', { name: shop.confirm.buy }));
    const dialog = await screen.findByRole('dialog', { name: shop.confirm.title });
    expect(dialog).toHaveTextContent('980 荷包蛋');
    await user.click(within(dialog).getByRole('button', { name: shop.confirm.confirm }));

    await waitFor(() => expect(getToast()).toBe(shop.success.title));
    expect((await shopApi.getWallet()).coinBalance).toBe(980);
    expect((await characterApi.getColors()).find((color) => color.id === 'sky')?.isOwned).toBe(
      true,
    );
  });

  it('AC-CHAR-02：儲存失敗時保留選擇，可以再按一次儲存', async () => {
    const user = userEvent.setup();
    const save = vi.spyOn(characterApi, 'saveLook').mockRejectedValueOnce(new Error('offline'));
    renderAt('/character/wardrobe');
    await openTab(user, text.wardrobe.tabs.color);
    await user.click(await screen.findByRole('button', { name: /陽光黃/ }));
    await user.click(screen.getByRole('button', { name: text.wardrobe.save }));
    expect(await screen.findByRole('alert')).toHaveTextContent(text.wardrobe.saveFailed);
    expect(mascotOf()).toHaveAttribute('data-color', '#FFEFA3');
    await user.click(screen.getByRole('button', { name: text.wardrobe.save }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('AC-CHAR-03：帽子與面飾可同時佩戴', async () => {
    resetSampleCharacter({ ownedAccessoryIds: ['sunglasses', 'cap'] });
    const user = userEvent.setup();
    renderAt('/character/wardrobe');
    await openTab(user, text.wardrobe.tabs.face);
    await user.click(await screen.findByRole('button', { name: /墨鏡/ }));
    await openTab(user, text.wardrobe.tabs.hat);
    await user.click(await screen.findByRole('button', { name: /棒球帽/ }));
    expect(mascotOf()).toHaveAttribute('data-hat', 'cap');
    expect(mascotOf()).toHaveAttribute('data-face', 'sunglasses');
  });

  it('AC-CHAR-04：同類換另一件會取代，AC-CHAR-05：選「不佩戴」可取下', async () => {
    resetSampleCharacter({ ownedAccessoryIds: ['cap', 'headband'] });
    const user = userEvent.setup();
    renderAt('/character/wardrobe');
    await openTab(user, text.wardrobe.tabs.hat);
    await user.click(await screen.findByRole('button', { name: /棒球帽/ }));
    await user.click(screen.getByRole('button', { name: /運動頭帶/ }));
    expect(mascotOf()).toHaveAttribute('data-hat', 'headband');
    await user.click(screen.getByRole('button', { name: new RegExp(text.notWearing) }));
    expect(mascotOf()).toHaveAttribute('data-hat', '');
  });

  it('AC-CHAR-06：有未儲存的變更時離開會先詢問，放棄後恢復原樣', async () => {
    resetSampleCharacter({ ownedAccessoryIds: ['cap'] });
    const user = userEvent.setup();
    renderAt('/character/wardrobe');
    await openTab(user, text.wardrobe.tabs.hat);
    await user.click(await screen.findByRole('button', { name: /棒球帽/ }));
    await user.click(screen.getByRole('button', { name: '返回' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: text.wardrobe.leaveDiscard }));
    expect((await characterApi.getLook()).hatId).toBeNull();
  });

  it('AC-CHAR-07：未擁有的目標款配件顯示條件與價格，可前往商店購買', async () => {
    const user = userEvent.setup();
    renderAt('/character/wardrobe');
    await openTab(user, text.wardrobe.tabs.hat);
    await user.click(await screen.findByRole('button', { name: /毛帽/ }));
    const detail = await screen.findByRole('status');
    expect(detail).toHaveTextContent('冬季運動 5 次免費獲得');
    expect(detail).toHaveTextContent('150 荷包蛋');
    expect(within(detail).getByRole('link', { name: text.wardrobe.goShop })).toBeInTheDocument();
  });

  it('AC-CHAR-07：未擁有的配件可以試穿，但不會變成已選擇、也不能儲存', async () => {
    const user = userEvent.setup();
    renderAt('/character/wardrobe');
    await openTab(user, text.wardrobe.tabs.hat);
    const panel = () => within(screen.getByRole('tabpanel'));
    await user.click(await panel().findByRole('button', { name: /棒球帽/ }));
    expect(mascotOf()).toHaveAttribute('data-hat', 'cap');
    expect(panel().getByRole('button', { name: /棒球帽/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.getByRole('button', { name: text.wardrobe.save })).toBeDisabled();
    // 預覽下方顯示試穿的名稱與取消的 X；試穿中不能儲存
    expect(screen.getByRole('button', { name: text.wardrobe.removeTryOn('棒球帽') })).toBeVisible();
    expect(screen.getByRole('region', { name: text.wardrobe.tryingOn })).toBeInTheDocument();
    expect(screen.getByText(text.wardrobe.tryOnCannotSave)).toBeInTheDocument();
    // 按 X 取消試穿
    await user.click(screen.getByRole('button', { name: text.wardrobe.removeTryOn('棒球帽') }));
    expect(mascotOf()).toHaveAttribute('data-hat', '');
    expect(screen.queryByRole('region', { name: text.wardrobe.tryingOn })).toBeNull();
    expect(screen.queryByText(text.wardrobe.tryOnCannotSave)).toBeNull();
    // 再點一次卡片也能取消試穿
    await user.click(panel().getByRole('button', { name: /棒球帽/ }));
    await user.click(panel().getByRole('button', { name: /棒球帽/ }));
    expect(mascotOf()).toHaveAttribute('data-hat', '');
  });

  it('AC-CHAR-08：未擁有的配件按「前往商店」，商店直接打開那件的購買視窗；取消回到衣櫃原本的分頁', async () => {
    const user = userEvent.setup();
    renderAt('/character/wardrobe');
    await openTab(user, text.wardrobe.tabs.hat);
    await user.click(await screen.findByRole('button', { name: /棒球帽/ }));
    await user.click(await screen.findByRole('link', { name: text.wardrobe.goShop }));
    expect(screen.getByTestId('where')).toHaveTextContent('/shop');
    const detail = await screen.findByRole('dialog', { name: '棒球帽' });

    await user.click(within(detail).getByRole('button', { name: shop.confirm.cancel }));

    await waitFor(() =>
      expect(screen.getByTestId('where')).toHaveTextContent('/character/wardrobe?tab=hat'),
    );
  });

  it('從商店自己點開的購買視窗，取消後留在商店', async () => {
    const user = userEvent.setup();
    renderAt('/shop');
    await user.click(await screen.findByRole('button', { name: '購買 棒球帽' }));
    await user.click(await screen.findByRole('button', { name: shop.confirm.cancel }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('where')).toHaveTextContent('/shop');
  });
});

describe('商店', () => {
  it('AC-SHOP-01：顯示兩種餘額與兩個分頁，「+」進入鹹酥雞分頁', async () => {
    const user = userEvent.setup();
    renderAt('/shop');
    expect(await screen.findByText('1,280')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: shop.tabs.outfit })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await user.click(screen.getByRole('button', { name: shop.addGems }));
    expect(screen.getByRole('tab', { name: shop.tabs.gem })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('AC-SHOP-01：按荷包蛋旁的「+」可以用鹹酥雞換荷包蛋', async () => {
    const user = userEvent.setup();
    dismissToast();
    renderAt('/shop');
    await user.click(await screen.findByRole('button', { name: shop.addCoins }));
    const dialog = screen.getByRole('dialog', { name: shop.exchange.title });
    // 預設 1 換 1，已是最小值
    expect(dialog).toHaveTextContent(shop.exchange.summary(1, 1).join(''));
    expect(screen.getByRole('button', { name: shop.exchange.min })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: shop.exchange.max }));
    expect(dialog).toHaveTextContent(shop.exchange.summary(12, 12).join(''));
    expect(screen.getByRole('button', { name: shop.exchange.increase })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: shop.exchange.decrease }));
    await user.click(screen.getByRole('button', { name: shop.exchange.submit }));
    // 再跳一次確認視窗，按了才扣款
    const confirmDialog = screen.getByRole('dialog', { name: shop.exchange.confirmTitle });
    expect(confirmDialog).toHaveTextContent(shop.exchange.summary(11, 11).join(''));
    // 取消在左、確認在右
    expect(
      within(confirmDialog)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual([shop.exchange.cancel, shop.exchange.confirm]);
    expect((await shopApi.getWallet()).gemBalance).toBe(12);
    await user.click(within(confirmDialog).getByRole('button', { name: shop.exchange.confirm }));

    await waitFor(() => expect(getToast()).toBe(shop.exchange.success));
    expect(await shopApi.getWallet()).toEqual({ coinBalance: 1291, gemBalance: 1 });
  });

  it('兌換鹹酥雞可以直接輸入數量：只收數字、超過持有數停在最大值，下方換算立即更新', async () => {
    const user = userEvent.setup();
    dismissToast();
    renderAt('/shop');
    await user.click(await screen.findByRole('button', { name: shop.addCoins }));
    const dialog = screen.getByRole('dialog', { name: shop.exchange.title });
    const input = screen.getByRole('textbox', { name: shop.exchange.amount });
    expect(input).toHaveValue('1');

    // 清空、輸入 5：文字與符號不收，換算馬上變成 5 換 5
    await user.clear(input);
    await user.type(input, '5a-.');
    expect(input).toHaveValue('5');
    expect(dialog).toHaveTextContent(shop.exchange.summary(5, 5).join(''));

    // 超過持有的 12 個：停在 12，加號跟著停用
    await user.type(input, '9');
    expect(input).toHaveValue('12');
    expect(dialog).toHaveTextContent(shop.exchange.summary(12, 12).join(''));
    expect(screen.getByRole('button', { name: shop.exchange.increase })).toBeDisabled();

    // 輸入框和按鈕共用同一個數量；清空或 0 時不能兌換，離開輸入框回到 1
    await user.click(screen.getByRole('button', { name: shop.exchange.decrease }));
    expect(input).toHaveValue('11');
    await user.clear(input);
    expect(screen.getByRole('button', { name: shop.exchange.submit })).toBeDisabled();
    await user.tab();
    expect(input).toHaveValue('1');
    expect(dialog).toHaveTextContent(shop.exchange.summary(1, 1).join(''));
    expect(screen.getByRole('button', { name: shop.exchange.submit })).toBeEnabled();
  });

  it('NFR-COM-08、AC-COIN-15：兌換失敗時說明並可重試，重試用同一個請求識別碼', async () => {
    const user = userEvent.setup();
    dismissToast();
    const exchange = vi
      .spyOn(shopApi, 'exchangeGems')
      .mockRejectedValueOnce(new ApiError(409, 'insufficient_gems'));
    renderAt('/shop');
    await user.click(await screen.findByRole('button', { name: shop.addCoins }));
    await user.click(screen.getByRole('button', { name: shop.exchange.submit }));
    const confirmDialog = screen.getByRole('dialog', { name: shop.exchange.confirmTitle });
    const confirm = within(confirmDialog).getByRole('button', { name: shop.exchange.confirm });
    await user.click(confirm);

    expect(await within(confirmDialog).findByRole('alert')).toHaveTextContent(shop.exchange.failed);
    expect(await shopApi.getWallet()).toMatchObject({ gemBalance: 12 });
    await waitFor(() => expect(confirm).toBeEnabled());

    await user.click(confirm);

    await waitFor(() => expect(getToast()).toBe(shop.exchange.success));
    expect(exchange).toHaveBeenCalledTimes(2);
    const [first, second] = exchange.mock.calls.map(([input]) => input);
    expect(second).toEqual(first);
    expect(await shopApi.getWallet()).toMatchObject({ gemBalance: 11 });
  });

  it('AC-SHOP-10 gem tab shows five packs', async () => {
    renderAt('/shop?tab=gem');
    const panel = await screen.findByRole('tabpanel');

    for (const gems of [30, 50, 100, 150, 300]) {
      const buy = within(panel).getByRole('button', { name: `購買 ${gems} 個鹹酥雞` });
      expect(buy.parentElement).toHaveTextContent(`NT$ ${gems}`);
    }
    expect(within(panel).getAllByRole('button', { name: /^購買 / })).toHaveLength(5);
    expect(screen.getByRole('tab', { name: shop.tabs.gem })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('FR-SHOP-01：按鹹酥雞旁的「+」進入購買鹹酥雞分頁', async () => {
    const user = userEvent.setup();
    renderAt('/shop');
    await user.click(await screen.findByRole('button', { name: shop.addGems }));

    expect(screen.getByRole('tab', { name: shop.tabs.gem })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('button', { name: '購買 30 個鹹酥雞' })).toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent('/shop?tab=gem');
  });

  it('NFR-COM-06：分頁可用鍵盤切換', async () => {
    const user = userEvent.setup();
    renderAt('/shop');
    const gemTab = await screen.findByRole('tab', { name: shop.tabs.gem });

    gemTab.focus();
    await user.keyboard('{Enter}');

    expect(gemTab).toHaveAttribute('aria-selected', 'true');
    screen.getByRole('tab', { name: shop.tabs.outfit }).focus();
    await user.keyboard(' ');
    expect(screen.getByRole('tab', { name: shop.tabs.outfit })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('FR-SHOP-07：確認購買後以表單 POST 把綠界付款欄位送到付款頁', async () => {
    const user = userEvent.setup();
    const buyGems = vi.spyOn(shopApi, 'buyGems').mockResolvedValue({
      orderId: '11111111-1111-4111-8111-111111111111',
      action: 'https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5',
      fields: { MerchantID: '3002607', TotalAmount: '30', CheckMacValue: 'ABC' },
    });
    const submitted: HTMLFormElement[] = [];
    vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(function (
      this: HTMLFormElement,
    ) {
      submitted.push(this);
    });
    renderAt('/shop?tab=gem');

    await user.click(await screen.findByRole('button', { name: '購買 30 個鹹酥雞' }));
    await user.click(screen.getByRole('button', { name: shop.gem.confirm.confirm }));

    await waitFor(() => expect(submitted).toHaveLength(1));
    expect(buyGems).toHaveBeenCalledWith({ gems: 30 });
    const [form] = submitted;
    expect(form.method).toBe('post');
    expect(form.action).toBe('https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5');
    const fields = Object.fromEntries(
      Array.from(form.querySelectorAll('input'), (input) => [input.name, input.value]),
    );
    expect(fields).toEqual({ MerchantID: '3002607', TotalAmount: '30', CheckMacValue: 'ABC' });
    expect(form.querySelectorAll('input[type="hidden"]')).toHaveLength(3);
    // 按上一頁回來時用來說明未完成付款
    expect(sessionStorage.getItem('gemOrder:pending')).toBe('11111111-1111-4111-8111-111111111111');
  });

  it('NFR-COM-08：建立訂單失敗時說明並可重試，不前往付款頁', async () => {
    const user = userEvent.setup();
    const buyGems = vi.spyOn(shopApi, 'buyGems').mockRejectedValueOnce(new Error('network'));
    const submit = vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(() => {});
    renderAt('/shop?tab=gem');

    await user.click(await screen.findByRole('button', { name: '購買 50 個鹹酥雞' }));
    await user.click(screen.getByRole('button', { name: shop.gem.confirm.confirm }));

    expect(await screen.findByRole('alert')).toHaveTextContent(shop.gem.failed);
    expect(submit).not.toHaveBeenCalled();
    buyGems.mockResolvedValueOnce({ orderId: 'x', action: 'https://pay.example/', fields: {} });
    await user.click(screen.getByRole('button', { name: shop.gem.confirm.confirm }));
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
  });

  it('AC-SHOP-02：類別篩選只顯示該類商品', async () => {
    const user = userEvent.setup();
    renderAt('/shop');
    await screen.findByText('棒球帽');
    await user.click(screen.getByRole('button', { name: shop.filters.face }));
    expect(screen.queryByText('棒球帽')).not.toBeInTheDocument();
    expect(screen.getByText('圓框眼鏡')).toBeInTheDocument();
  });

  it('AC-SHOP-02：六個類別都排在同一列，放不下的可以左右捲', async () => {
    renderAt('/shop');
    await screen.findByText('棒球帽');
    for (const key of ['color', 'face', 'hat', 'accessory', 'sock', 'special'] as const) {
      expect(screen.getByRole('button', { name: shop.filters[key] })).toBeInTheDocument();
    }
  });

  it('AC-SHOP-02：類別兩端箭頭依捲動位置啟用，按下去捲一整頁', async () => {
    const user = userEvent.setup();
    const scrollBy = vi.fn();
    Element.prototype.scrollBy = scrollBy;
    const sizes = { scrollWidth: 400, clientWidth: 200 };
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(
      () => sizes.scrollWidth,
    );
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(
      () => sizes.clientWidth,
    );
    renderAt('/shop');
    await screen.findByText('棒球帽');
    const prev = screen.getByRole('button', { name: shop.prevFilters });
    const next = screen.getByRole('button', { name: shop.nextFilters });
    // 一開始在最左邊：只能往右
    expect(prev).toBeDisabled();
    expect(next).toBeEnabled();

    await user.click(next);
    expect(scrollBy).toHaveBeenLastCalledWith(expect.objectContaining({ left: 176 }));

    // 滑到最右邊（用手滑也一樣會更新）：只能往左
    const list = screen.getByRole('group', { name: shop.filterLabel })
      .firstElementChild as HTMLElement;
    list.scrollLeft = 200;
    fireEvent.scroll(list);
    expect(prev).toBeEnabled();
    expect(next).toBeDisabled();
    await user.click(prev);
    expect(scrollBy).toHaveBeenLastCalledWith(expect.objectContaining({ left: -176 }));
    vi.restoreAllMocks();
    delete (Element.prototype as { scrollBy?: unknown }).scrollBy;
  });

  it('AC-SHOP-02：擁有狀態與類別可一起篩選，顏色類顯示顏色卡片', async () => {
    const user = userEvent.setup();
    renderAt('/shop');
    await screen.findByText('棒球帽');
    const press = (name: string) => user.click(screen.getByRole('button', { name }));

    await press(shop.filters.color);
    expect(screen.getByText('天空藍')).toBeInTheDocument();
    expect(screen.queryByText('棒球帽')).not.toBeInTheDocument();
    expect(screen.getByText('草綠')).toBeInTheDocument();
    await press(shop.ownership.unowned);
    expect(screen.queryByText('草綠')).not.toBeInTheDocument();
    expect(screen.getByText('天空藍')).toBeInTheDocument();
    // 再按一次類別就取消類別篩選
    await press(shop.filters.color);
    expect(screen.getByText('棒球帽')).toBeInTheDocument();
  });

  it('AC-SHOP-02：「隱藏已擁有」開關藏起已擁有的商品，關掉後回來', async () => {
    const user = userEvent.setup();
    renderAt('/shop');
    await screen.findByText('棒球帽');
    const toggle = () => screen.getByRole('switch', { name: shop.hideOwned });
    const ownedTags = () => screen.queryAllByText(shop.card.owned);

    expect(ownedTags()).not.toHaveLength(0);
    await user.click(toggle());
    expect(ownedTags()).toHaveLength(0);
    expect(screen.queryByText('草綠')).not.toBeInTheDocument();
    await user.click(toggle());
    expect(screen.getByText('草綠')).toBeInTheDocument();
  });

  it('AC-SHOP-02：搜尋欄位依名稱篩選商品', async () => {
    const user = userEvent.setup();
    renderAt('/shop');
    await screen.findByText('棒球帽');
    await user.type(screen.getByRole('searchbox', { name: shop.search }), '眼鏡');
    expect(screen.queryByText('棒球帽')).not.toBeInTheDocument();
    expect(screen.getByText('圓框眼鏡')).toBeInTheDocument();
  });

  it('AC-SHOP-02：選了類別後按「全部」會取消類別篩選', async () => {
    const user = userEvent.setup();
    renderAt('/shop');
    await screen.findByText('棒球帽');
    const all = screen.getByRole('button', { name: shop.ownership.all });
    await user.click(screen.getByRole('button', { name: shop.filters.face }));
    expect(screen.queryByText('棒球帽')).not.toBeInTheDocument();
    expect(all).toHaveAttribute('aria-pressed', 'false');

    await user.click(all);
    expect(screen.getByText('棒球帽')).toBeInTheDocument();
    expect(all).toHaveAttribute('aria-pressed', 'true');
  });

  it('AC-SHOP-03：已擁有顯示「已擁有」；目標款顯示價格，「查看條件」顯示條件與進度 2 / 5', async () => {
    const user = userEvent.setup();
    renderAt('/shop');
    expect(await screen.findByRole('button', { name: '購買 棒球帽' })).toBeEnabled();
    expect(screen.getByText('墨鏡').closest('[aria-disabled]')).toHaveTextContent(shop.card.owned);
    const beanie = screen.getByRole('button', { name: '購買 毛帽' }).parentElement;
    expect(beanie).toHaveTextContent('150');
    expect(beanie).not.toHaveTextContent('冬季運動 5 次');
    // 基本款沒有「查看條件」
    expect(screen.queryByRole('button', { name: '查看條件 棒球帽' })).toBeNull();

    await user.click(screen.getByRole('button', { name: '查看條件 毛帽' }));
    const detail = await screen.findByRole('dialog', { name: '毛帽' });
    expect(detail).toHaveTextContent('冬季運動 5 次');
    expect(within(detail).getByRole('progressbar', { name: '2 / 5' })).toBeInTheDocument();
    expect(detail).toHaveTextContent('150 荷包蛋');
  });

  it('FR-COIN-10：商店也能買特殊顏色；未擁有的卡片跟衣櫃一樣在右上角顯示鎖頭', async () => {
    const user = userEvent.setup();
    renderAt('/shop');
    const sky = await screen.findByRole('button', { name: '購買 天空藍' });
    expect(sky.parentElement).toHaveTextContent('300');
    await user.click(sky);
    const detail = await screen.findByRole('dialog', { name: '天空藍' });
    expect(within(detail).getByRole('progressbar', { name: '7 / 10' })).toBeInTheDocument();
    await user.click(within(detail).getByRole('button', { name: shop.confirm.buy }));
    await user.click(await screen.findByRole('button', { name: shop.confirm.confirm }));
    await waitFor(async () => expect((await shopApi.getWallet()).coinBalance).toBe(980));
  });

  it('FR-COIN-10、11：目標款也能購買，購買視窗顯示免費獲得的條件與目前進度', async () => {
    const user = userEvent.setup();
    renderAt('/shop');
    await user.click(await screen.findByRole('button', { name: '購買 毛帽' }));
    const detail = await screen.findByRole('dialog', { name: '毛帽' });
    expect(detail).toHaveTextContent('冬季運動 5 次');
    expect(within(detail).getByRole('progressbar', { name: '2 / 5' })).toHaveValue(2);
    await user.click(within(detail).getByRole('button', { name: shop.confirm.buy }));
    const dialog = await screen.findByRole('dialog', { name: shop.confirm.title });
    await user.click(within(dialog).getByRole('button', { name: shop.confirm.confirm }));
    await waitFor(async () => expect((await shopApi.getWallet()).coinBalance).toBe(1130));
  });

  it('AC-SHOP-03：商品依序排可購買、已擁有（所有道具都能購買，沒有只能解鎖的狀態）', async () => {
    renderAt('/shop');
    await screen.findByRole('button', { name: '購買 棒球帽' });
    const ranks = screen
      .getAllByRole('listitem')
      .map((card) => (within(card).queryByText(shop.card.owned) ? 1 : 0));
    expect(ranks).toContain(0);
    expect(ranks).toContain(1);
    expect(ranks).toEqual([...ranks].sort((x, y) => x - y));
  });

  it('AC-SHOP-04：購買要先確認（1,280 買 90 的棒球帽），成功後扣款、跳「購買成功」小提示且商品變成已擁有', async () => {
    const user = userEvent.setup();
    dismissToast();
    renderAt('/shop');
    await user.click(await screen.findByRole('button', { name: /棒球帽/ }));
    // 第一步是物品：標題是名稱，不顯示購買後餘額
    const detail = await screen.findByRole('dialog', { name: '棒球帽' });
    expect(detail).not.toHaveTextContent(shop.confirm.balanceAfter);
    await user.click(within(detail).getByRole('button', { name: shop.confirm.buy }));
    // 第二步：確認購買？與購買後餘額，還沒按確認前不會扣款
    const dialog = await screen.findByRole('dialog', { name: shop.confirm.title });
    expect(dialog).toHaveTextContent('1,190 荷包蛋');
    expect((await shopApi.getWallet()).coinBalance).toBe(1280);
    await user.click(within(dialog).getByRole('button', { name: shop.confirm.confirm }));
    await waitFor(() => expect(getToast()).toBe(shop.success.title));
    expect((await shopApi.getWallet()).coinBalance).toBe(1190);
    expect(screen.queryByRole('button', { name: /購買 棒球帽/ })).not.toBeInTheDocument();
  });

  it('AC-SHOP-06、AC-COIN-37：荷包蛋不足時不能購買，名稱下方顯示差額，沒有兌換與儲值入口', async () => {
    resetSampleCharacter({ wallet: { coinBalance: 50, gemBalance: 12 } });
    const user = userEvent.setup();
    renderAt('/shop');
    await user.click(await screen.findByRole('button', { name: /圓框眼鏡/ }));
    const dialog = await screen.findByRole('dialog', { name: '圓框眼鏡' });
    expect(within(dialog).getByRole('alert')).toHaveTextContent(shop.confirm.shortfall(40));
    expect(within(dialog).getByRole('button', { name: shop.confirm.buy })).toBeDisabled();
    expect(within(dialog).getAllByRole('button')).toHaveLength(2);
    expect((await shopApi.getWallet()).coinBalance).toBe(50);
  });

  it('AC-SHOP-08：連按兩次確認只購買一次', async () => {
    const user = userEvent.setup();
    const buy = vi.spyOn(shopApi, 'purchaseItem');
    renderAt('/shop');
    await user.click(await screen.findByRole('button', { name: /棒球帽/ }));
    await user.click(await screen.findByRole('button', { name: shop.confirm.buy }));
    const confirm = await screen.findByRole('button', { name: shop.confirm.confirm });
    await user.dblClick(confirm);
    await waitFor(() => expect(getToast()).toBe(shop.success.title));
    expect(buy).toHaveBeenCalledTimes(1);
    expect((await shopApi.getWallet()).coinBalance).toBe(1190);
  });
});

const resultDialog = () => screen.findByRole('dialog');

describe('購買鹹酥雞的付款結果', () => {
  const ORDER_ID = '11111111-1111-4111-8111-111111111111';
  const result = shop.gem.result;
  const order = (status: 'pending' | 'paid' | 'failed') => ({
    id: ORDER_ID,
    gems: 30 as const,
    amountTwd: 30,
    status,
    createdAt: 0,
    paidAt: status === 'paid' ? 1 : null,
  });
  const withOrder = (status: 'pending' | 'paid' | 'failed', gemBalance: number) =>
    resetSampleCharacter({ wallet: { coinBalance: 1280, gemBalance }, gemOrders: [order(status)] });

  it('AC-SHOP-11 completed payment credits gems：返回後彈窗顯示購買完成與 42 個', async () => {
    withOrder('paid', 42);
    renderAt(`/shop?tab=gem&order=${ORDER_ID}&result=done`);

    const dialog = await resultDialog();
    expect(dialog).toHaveTextContent(result.done.title);
    expect(dialog).toHaveTextContent(result.done.description(30, 42));
  });

  it('AC-SHOP-18 notification arrives after return：先顯示處理中且無失敗，入帳後改為購買完成', async () => {
    withOrder('pending', 12);
    renderAt(`/shop?tab=gem&order=${ORDER_ID}&result=done`);

    const dialog = await resultDialog();
    expect(dialog).toHaveTextContent(result.processing.title);
    expect(screen.queryByText(result.failed.title)).not.toBeInTheDocument();

    withOrder('paid', 42);
    await waitFor(() => expect(dialog).toHaveTextContent(result.done.description(30, 42)), {
      timeout: 3000,
    });
  });

  it('AC-SHOP-18：入帳後等新的餘額取得才改為購買完成，不先顯示舊餘額', async () => {
    withOrder('pending', 12);
    renderAt(`/shop?tab=gem&order=${ORDER_ID}&result=done`);
    const dialog = await resultDialog();
    expect(dialog).toHaveTextContent(result.processing.title);

    // 入帳後重新取得餘額的請求先卡住
    let releaseWallet: (() => void) | undefined;
    vi.spyOn(shopApi, 'getWallet').mockImplementation(
      () =>
        new Promise((resolve) => {
          releaseWallet = () => resolve({ coinBalance: 1280, gemBalance: 42 });
        }),
    );
    const getOrder = vi.spyOn(shopApi, 'getGemOrder');
    withOrder('paid', 42);
    await waitFor(
      async () => expect((await getOrder.mock.results.at(-1)?.value)?.status).toBe('paid'),
      { timeout: 3000 },
    );

    expect(dialog).not.toHaveTextContent(result.done.description(30, 12));
    expect(dialog).toHaveTextContent(result.processing.title);
    releaseWallet?.();
    await waitFor(() => expect(dialog).toHaveTextContent(result.done.description(30, 42)));
  });

  it('AC-SHOP-12 canceled payment does not credit gems：按上一頁回來彈窗說明未完成付款，鹹酥雞仍為 12', async () => {
    withOrder('pending', 12);
    sessionStorage.setItem('gemOrder:pending', ORDER_ID);
    renderAt('/shop?tab=gem');

    const dialog = await resultDialog();
    expect(dialog).toHaveTextContent(result.notCompleted.title);
    expect(screen.getByRole('group', { name: shop.balanceLabel })).toHaveTextContent(
      `${shop.currency.gem}12`,
    );
    expect(sessionStorage.getItem('gemOrder:pending')).toBeNull();
  });

  it('AC-SHOP-12：按上一頁回來只查一次訂單，不重複查詢', async () => {
    withOrder('pending', 12);
    sessionStorage.setItem('gemOrder:pending', ORDER_ID);
    const getOrder = vi.spyOn(shopApi, 'getGemOrder');
    renderAt('/shop?tab=gem');

    expect(await resultDialog()).toHaveTextContent(result.notCompleted.title);
    await new Promise((resolve) => setTimeout(resolve, 2500));
    expect(getOrder).toHaveBeenCalledTimes(1);
  });

  it('FR-SHOP-08：從綠界的返回商店（result=back）回來也說明未完成付款', async () => {
    withOrder('pending', 12);
    renderAt(`/shop?tab=gem&order=${ORDER_ID}&result=back`);

    expect(await resultDialog()).toHaveTextContent(result.notCompleted.title);
  });

  it('FR-SHOP-08：付款失敗時彈窗說明沒有扣款', async () => {
    withOrder('failed', 12);
    renderAt(`/shop?tab=gem&order=${ORDER_ID}&result=done`);

    const dialog = await resultDialog();
    expect(dialog).toHaveTextContent(result.failed.title);
    expect(dialog).toHaveTextContent(result.failed.description);
  });

  it('FR-SHOP-08：按確定關閉彈窗並移除網址上的訂單參數', async () => {
    const user = userEvent.setup();
    withOrder('paid', 42);
    renderAt(`/shop?tab=gem&order=${ORDER_ID}&result=done`);

    await resultDialog();
    await user.click(screen.getByRole('button', { name: result.ok }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/shop\?tab=gem$/);
  });
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DialogFrameContext } from '@/components/dialogFrame';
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

  it('AC-CHAR-02：未解鎖的顏色點了不會選取，顯示解鎖條件', async () => {
    const user = userEvent.setup();
    renderAt('/character/wardrobe');
    await openTab(user, text.wardrobe.tabs.color);
    const locked = await screen.findByRole('button', { name: /天空藍/ });
    await user.click(locked);
    expect(locked).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('4 / 10')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: text.wardrobe.save })).toBeDisabled();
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

  it('AC-CHAR-07：未解鎖的解鎖型配件顯示條件與進度', async () => {
    const user = userEvent.setup();
    renderAt('/character/wardrobe');
    await openTab(user, text.wardrobe.tabs.hat);
    await user.click(await screen.findByRole('button', { name: /毛帽/ }));
    expect(await screen.findByText(/冬季運動 5 次/)).toBeInTheDocument();
    expect(screen.getByText('2 / 5')).toBeInTheDocument();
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

  it('AC-CHAR-08：未擁有的購買型配件可前往商店', async () => {
    const user = userEvent.setup();
    renderAt('/character/wardrobe');
    await openTab(user, text.wardrobe.tabs.hat);
    await user.click(await screen.findByRole('button', { name: /棒球帽/ }));
    await user.click(await screen.findByRole('link', { name: text.wardrobe.goShop }));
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

  it('AC-SHOP-02：類別篩選只顯示該類商品', async () => {
    const user = userEvent.setup();
    renderAt('/shop');
    await screen.findByText('棒球帽');
    await user.click(screen.getByRole('button', { name: shop.filters.face }));
    expect(screen.queryByText('棒球帽')).not.toBeInTheDocument();
    expect(screen.getByText('圓框眼鏡')).toBeInTheDocument();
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

  it('AC-SHOP-03：卡片有可購買、已擁有、未解鎖三種狀態', async () => {
    renderAt('/shop');
    expect(await screen.findByRole('button', { name: /棒球帽/ })).toBeEnabled();
    expect(screen.getAllByText(shop.card.owned).length).toBeGreaterThan(0);
    expect(screen.getAllByText(shop.card.locked).length).toBeGreaterThan(0);

    // 條件與進度按「查看條件」才顯示
    await userEvent.click(screen.getByRole('button', { name: `${shop.card.viewCondition} 毛帽` }));
    const dialog = screen.getByRole('dialog', { name: '毛帽' });
    expect(dialog).toHaveTextContent('冬季運動 5 次');
    expect(dialog).toHaveTextContent('2 / 5');
    expect(dialog).toHaveTextContent(zhTW.badge.detail.condition);
  });

  it('AC-SHOP-03：商品依序排可購買、未獲得、已擁有', async () => {
    renderAt('/shop');
    await screen.findByRole('button', { name: /棒球帽/ });
    // 每張卡片依畫面順序歸類：有「購買」按鈕＝可購買，有「未獲得」＝未獲得，有「已擁有」＝已擁有
    const ranks = screen.getAllByRole('listitem').map((card) => {
      if (within(card).queryByText(shop.card.owned)) return 2;
      if (within(card).queryByText(shop.card.locked)) return 1;
      return 0;
    });
    expect(ranks).toContain(0);
    expect(ranks).toContain(1);
    expect(ranks).toContain(2);
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
  });

  it('AC-SHOP-04：購買要先確認，成功後扣款、跳「購買成功」小提示且商品變成已擁有', async () => {
    const user = userEvent.setup();
    dismissToast();
    renderAt('/shop');
    await user.click(await screen.findByRole('button', { name: /棒球帽/ }));
    // 確認視窗：還沒按確認前不會扣款
    expect(await screen.findByText(shop.confirm.title)).toBeInTheDocument();
    expect((await shopApi.getWallet()).coinBalance).toBe(1280);
    await user.click(screen.getByRole('button', { name: shop.confirm.confirm }));
    await waitFor(() => expect(getToast()).toBe(shop.success.title));
    expect((await shopApi.getWallet()).coinBalance).toBe(980);
    expect(screen.queryByRole('button', { name: /購買 棒球帽/ })).not.toBeInTheDocument();
  });

  it('AC-SHOP-06：荷包蛋不足時不能購買並說明原因', async () => {
    resetSampleCharacter({ wallet: { coinBalance: 10, gemBalance: 12 } });
    const user = userEvent.setup();
    renderAt('/shop');
    await user.click(await screen.findByRole('button', { name: /棒球帽/ }));
    expect(await screen.findByText(shop.confirm.shortCoin)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: shop.confirm.confirm })).toBeDisabled();
  });

  it('AC-SHOP-07：鹹酥雞不足時可前往購買鹹酥雞', async () => {
    resetSampleCharacter({ wallet: { coinBalance: 1280, gemBalance: 0 } });
    const user = userEvent.setup();
    renderAt('/shop');
    await user.click(await screen.findByRole('button', { name: /運動頭帶/ }));
    expect(await screen.findByText(shop.confirm.shortGem)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: shop.confirm.goBuyGems }));
    expect(screen.getByRole('tab', { name: shop.tabs.gem })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('AC-SHOP-08：連按兩次確認只購買一次', async () => {
    const user = userEvent.setup();
    const buy = vi.spyOn(shopApi, 'purchaseItem');
    renderAt('/shop');
    await user.click(await screen.findByRole('button', { name: /棒球帽/ }));
    const confirm = await screen.findByRole('button', { name: shop.confirm.confirm });
    await user.dblClick(confirm);
    await waitFor(() => expect(getToast()).toBe(shop.success.title));
    expect(buy).toHaveBeenCalledTimes(1);
    expect((await shopApi.getWallet()).coinBalance).toBe(980);
  });

  it('AC-SHOP-10：鹹酥雞有四種數量', async () => {
    renderAt('/shop?tab=gem');
    expect(await screen.findAllByRole('button', { name: /^購買 \d+ 個鹹酥雞$/ })).toHaveLength(4);
  });

  it('AC-SHOP-11：購買鹹酥雞後餘額增加（暫代付款）', async () => {
    const user = userEvent.setup();
    renderAt('/shop?tab=gem');
    await user.click((await screen.findAllByRole('button', { name: /^購買 \d+ 個鹹酥雞$/ }))[0]);
    // 先跳確認視窗，還沒確認前不入帳
    expect((await shopApi.getWallet()).gemBalance).toBe(12);
    await user.click(await screen.findByRole('button', { name: shop.gem.confirm.confirm }));
    await waitFor(() => expect(getToast()).toBe(shop.success.title));
    expect((await shopApi.getWallet()).gemBalance).toBe(15);
    expect(screen.queryByRole('status')).toBeNull();
  });
});

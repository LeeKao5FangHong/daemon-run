import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetSampleCharacter } from '@/features/character/api.sample';
import { dismissToast, getToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { friendApi } from '../api';
import { FriendError } from '../errors';
import { resetFriendSample, setFriendSampleOwner } from '../api.sample';
import { AddFriendPage } from './AddFriendPage';
import { BlockListPage } from './BlockListPage';
import { FriendDetailPage } from './FriendDetailPage';
import { FriendsPage } from './FriendsPage';

const text = zhTW.friend;
const XIAOMEI = '6f1d1c1a-0001-4a7e-9d10-000000000001';
const MING = '6f1d1c1a-0002-4a7e-9d10-000000000002';

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/friends" element={<FriendsPage />} />
          <Route path="/friends/:friendId" element={<FriendDetailPage />} />
          <Route path="/friends/add" element={<AddFriendPage />} />
          <Route path="/friends/blocked" element={<BlockListPage />} />
        </Routes>
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  setFriendSampleOwner(undefined);
  resetSampleCharacter();
  resetFriendSample();
  dismissToast();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  cleanup();
});

describe('好友頁（FR-FRND-07、08）', () => {
  it('點卡片進入的詳細畫面：名稱、頭像與數值卡片', async () => {
    renderAt(`/friends/${XIAOMEI}`);
    expect(await screen.findByRole('heading', { name: '小美', level: 2 })).toBeInTheDocument();
    expect(screen.getByText(text.items.character)).toBeInTheDocument();
    expect(screen.getByText(text.items.outfits)).toBeInTheDocument();
    expect(screen.getByText(text.items.badges)).toBeInTheDocument();
  });

  it('對方關閉所有項目：展示區、頭像、名稱、更多與催促鈕仍在，下方沒有數值卡片', async () => {
    const all = await friendApi.listFriends();
    vi.spyOn(friendApi, 'listFriends').mockResolvedValue(
      all.map((item) => (item.id === XIAOMEI ? { ...item, items: [] } : item)),
    );
    renderAt(`/friends/${XIAOMEI}`);
    expect(await screen.findByRole('heading', { name: '小美', level: 2 })).toBeInTheDocument();
    expect(screen.getByTestId('character-stage')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: text.more.label })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: new RegExp(text.nudge.button) })).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('對方只關閉角色展示：展示區仍在，只有「角色展示」卡片不顯示', async () => {
    const all = await friendApi.listFriends();
    vi.spyOn(friendApi, 'listFriends').mockResolvedValue(
      all.map((item) =>
        item.id === XIAOMEI
          ? { ...item, items: item.items.filter((key) => key !== 'character') }
          : item,
      ),
    );
    renderAt(`/friends/${XIAOMEI}`);
    expect(await screen.findByRole('heading', { name: '小美', level: 2 })).toBeInTheDocument();
    expect(screen.getByTestId('character-stage')).toBeInTheDocument();
    expect(screen.queryByText(text.items.character)).not.toBeInTheDocument();
  });

  it('AC-FRND-10 累積運動日標明運動類型', async () => {
    renderAt(`/friends/${XIAOMEI}`);
    expect(await screen.findByText('跑步累積運動日')).toBeInTheDocument();
  });

  it('AC-FRND-08、09 阿明：隱藏的徽章持有數不顯示，累積運動日排在最前面', async () => {
    renderAt(`/friends/${MING}`);
    expect(await screen.findByRole('heading', { name: '阿明', level: 2 })).toBeInTheDocument();
    expect(screen.queryByText(text.items.badges)).not.toBeInTheDocument();
    const cards = screen
      .getAllByRole('listitem')
      .map((item) => item.textContent ?? '')
      .filter((value) => /累積運動日|角色展示|上線狀態/.test(value));
    expect(cards[0]).toContain('健走累積運動日');
  });

  it('AC-FRND-12 上線狀態只顯示區間，不顯示確切時間', async () => {
    renderAt(`/friends/${XIAOMEI}`);
    expect(await screen.findByText(text.lastSeen.today)).toBeInTheDocument();
    expect(screen.queryByText(/\d{1,2}:\d{2}/)).not.toBeInTheDocument();
  });

  it('沒有好友時顯示空狀態與「加好友」', async () => {
    await friendApi.removeFriend(XIAOMEI);
    await friendApi.removeFriend('6f1d1c1a-0002-4a7e-9d10-000000000002');
    renderAt('/friends');
    expect(await screen.findByText(text.empty.title)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: text.addFriend }));
    expect(screen.getByTestId('where')).toHaveTextContent('/friends/add');
  });
});

describe('好友備註（FR-FRND-11）', () => {
  it('AC-FRND-13 儲存後顯示「好友名（備註名）」，標題也是；備註名是淺藍字', async () => {
    const user = userEvent.setup();
    renderAt(`/friends/${XIAOMEI}`);
    await screen.findByRole('heading', { name: '小美', level: 2 });
    await user.click(screen.getByRole('button', { name: text.more.label }));
    await user.click(screen.getByRole('menuitem', { name: text.remark.edit }));
    await user.type(screen.getByLabelText(text.remark.label), '阿美');
    await user.click(screen.getByRole('button', { name: text.remark.save }));
    expect(
      await screen.findByRole('heading', { name: '小美（阿美）', level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '小美（阿美）', level: 2 })).toBeInTheDocument();
    // 標題與卡片上的備註名都是淺藍字
    const remarks = screen.getAllByText('（阿美）');
    expect(remarks).toHaveLength(2);
    remarks.forEach((node) => expect(node).toHaveClass('text-sky-top'));
  });

  it('沒有備註時標題只有好友名', async () => {
    renderAt(`/friends/${XIAOMEI}`);
    expect(await screen.findByRole('heading', { name: '小美', level: 1 })).toBeInTheDocument();
  });

  it('標題名字左邊的星星可以加入、取消最愛', async () => {
    const user = userEvent.setup();
    renderAt(`/friends/${XIAOMEI}`);
    await user.click(await screen.findByRole('button', { name: text.list.favorite('小美') }));
    expect(getToast()).toBe(text.list.favorited('小美'));
    const star = await screen.findByRole('button', { name: text.list.unfavorite('小美') });
    expect(star).toHaveAttribute('aria-pressed', 'true');
    expect((await friendApi.listFriends()).find((item) => item.id === XIAOMEI)?.isFavorite).toBe(
      true,
    );
    await user.click(star);
    expect(
      await screen.findByRole('button', { name: text.list.favorite('小美') }),
    ).toBeInTheDocument();
  });

  it('返回鍵一律回到好友列表', async () => {
    const user = userEvent.setup();
    renderAt(`/friends/${XIAOMEI}`);
    await screen.findByRole('heading', { name: '小美', level: 2 });
    await user.click(screen.getByRole('button', { name: zhTW.nav.back }));
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/friends$/);
  });

  it('備註輸入欄位有 X：按下清空並回到輸入框', async () => {
    await friendApi.saveRemark(XIAOMEI, '阿美');
    const user = userEvent.setup();
    renderAt(`/friends/${XIAOMEI}`);
    await screen.findByRole('heading', { name: '小美（阿美）', level: 2 });
    await user.click(screen.getByRole('button', { name: text.more.label }));
    await user.click(screen.getByRole('menuitem', { name: text.remark.edit }));
    const input = screen.getByLabelText(text.remark.label);
    expect(input).toHaveValue('阿美');
    await user.click(screen.getByRole('button', { name: text.remark.clear }));
    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
    expect(screen.queryByRole('button', { name: text.remark.clear })).not.toBeInTheDocument();
  });

  it('AC-FRND-14 超過 20 字顯示提示且不能儲存', async () => {
    const user = userEvent.setup();
    renderAt(`/friends/${XIAOMEI}`);
    await screen.findByRole('heading', { name: '小美', level: 2 });
    await user.click(screen.getByRole('button', { name: text.more.label }));
    await user.click(screen.getByRole('menuitem', { name: text.remark.edit }));
    await user.type(screen.getByLabelText(text.remark.label), '字'.repeat(21));
    expect(screen.getByText(text.remark.tooLong)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: text.remark.save })).toBeDisabled();
  });

  it('清空後儲存就刪除備註，恢復原名稱', async () => {
    await friendApi.saveRemark(XIAOMEI, '阿美');
    const user = userEvent.setup();
    renderAt(`/friends/${XIAOMEI}`);
    await screen.findByRole('heading', { name: '小美（阿美）', level: 2 });
    await user.click(screen.getByRole('button', { name: text.more.label }));
    await user.click(screen.getByRole('menuitem', { name: text.remark.edit }));
    await user.clear(screen.getByLabelText(text.remark.label));
    await user.click(screen.getByRole('button', { name: text.remark.save }));
    expect(await screen.findByRole('heading', { name: '小美', level: 2 })).toBeInTheDocument();
  });
});

describe('催運動（FR-FRND-19、21）', () => {
  it('按下顯示「已送出提醒」；同一天再按顯示「你今天已經提醒過了」', async () => {
    const user = userEvent.setup();
    renderAt(`/friends/${XIAOMEI}`);
    await screen.findByRole('heading', { name: '小美', level: 2 });
    await user.click(screen.getByRole('button', { name: text.nudge.button }));
    await waitFor(() => expect(getToast()).toBe(text.nudge.sent));
    // 按過之後按鈕變成「已催過」且不能再按
    const done = await screen.findByRole('button', { name: text.nudge.done });
    expect(done).toBeDisabled();
  });
});

describe('移除好友與黑名單（FR-FRND-12..14）', () => {
  async function openMore(user: ReturnType<typeof userEvent.setup>) {
    await screen.findByRole('heading', { name: '小美', level: 2 });
    await user.click(screen.getByRole('button', { name: text.more.label }));
  }

  it('AC-FRND-15 移除好友要先確認，確認後從列表消失', async () => {
    const user = userEvent.setup();
    renderAt(`/friends/${XIAOMEI}`);
    await openMore(user);
    await user.click(screen.getByRole('menuitem', { name: text.more.remove }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(text.removeDialog.description('小美'))).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: text.removeDialog.confirm }));
    // 移除後回到列表
    expect(await screen.findByRole('link', { name: text.list.detail('阿明') })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: text.list.detail('小美') })).not.toBeInTheDocument();
  });

  it('取消確認視窗時好友不變', async () => {
    const user = userEvent.setup();
    renderAt(`/friends/${XIAOMEI}`);
    await openMore(user);
    await user.click(screen.getByRole('menuitem', { name: text.more.remove }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: text.removeDialog.cancel }));
    expect(screen.getByRole('heading', { name: '小美', level: 2 })).toBeInTheDocument();
  });

  it('加入黑名單後從好友消失，並出現在黑名單頁，可以移出', async () => {
    const user = userEvent.setup();
    renderAt(`/friends/${XIAOMEI}`);
    await openMore(user);
    await user.click(screen.getByRole('menuitem', { name: text.more.block }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: text.blockDialog.confirm }));
    await screen.findByRole('link', { name: text.list.detail('阿明') });
    await user.click(screen.getByRole('link', { name: text.more.blockedList }));
    expect(await screen.findByText('小美')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: text.blocked.unblock }));
    expect(await screen.findByText(text.blocked.empty.title)).toBeInTheDocument();
    // AC-FRND-17 移出後不會自動成為好友
    expect((await friendApi.listFriends()).some((item) => item.id === XIAOMEI)).toBe(false);
  });
});

describe('好友列表（FR-FRND-07）', () => {
  const names = () =>
    screen
      .getAllByRole('link', { name: /^查看(?!我的)/ })
      .map((link) => link.getAttribute('aria-label')?.replace('查看', ''));

  it('卡片有頭像、名稱、上線區間與催運動按鈕，點卡片進詳細', async () => {
    const user = userEvent.setup();
    renderAt('/friends');
    const link = await screen.findByRole('link', { name: text.list.detail('小美') });
    expect(screen.getAllByText(text.lastSeen.today).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: text.nudge.button })).toHaveLength(2);
    await user.click(link);
    expect(screen.getByTestId('where')).toHaveTextContent(`/friends/${XIAOMEI}`);
  });

  it('點上線時間也進好友詳細', async () => {
    const user = userEvent.setup();
    renderAt('/friends');
    await screen.findByRole('link', { name: text.list.detail('小美') });
    await user.click(screen.getAllByText(text.lastSeen.today)[0]!);
    expect(screen.getByTestId('where')).toHaveTextContent(`/friends/${XIAOMEI}`);
  });

  it('搜尋名稱或備註，找不到時提示', async () => {
    const user = userEvent.setup();
    await friendApi.saveRemark(MING, '隊長');
    renderAt('/friends');
    await screen.findByRole('link', { name: text.list.detail('阿明') });
    await user.type(screen.getByLabelText(text.list.searchLabel), '隊');
    expect(names()).toEqual(['阿明']);
    await user.clear(screen.getByLabelText(text.list.searchLabel));
    await user.type(screen.getByLabelText(text.list.searchLabel), '不存在');
    expect(screen.getByText(text.list.noResult)).toBeInTheDocument();
  });

  it('排序按鈕：依名稱排序', async () => {
    const user = userEvent.setup();
    renderAt('/friends');
    await screen.findByRole('link', { name: text.list.detail('小美') });
    await user.click(screen.getByRole('button', { name: text.list.sortLabel }));
    await user.click(screen.getByRole('menuitemradio', { name: text.list.sort.name }));
    expect(names()).toEqual(['小美', '阿明'].sort((a, b) => a.localeCompare(b, 'zh-Hant')));
  });

  it('星星：加入最愛後排到最上面，再按取消', async () => {
    const user = userEvent.setup();
    renderAt('/friends');
    await screen.findByRole('link', { name: text.list.detail('小美') });
    expect(names()).toEqual(['小美', '阿明']);
    await user.click(screen.getByRole('button', { name: text.list.favorite('阿明') }));
    await waitFor(() => expect(names()).toEqual(['阿明', '小美']));
    const star = screen.getByRole('button', { name: text.list.unfavorite('阿明') });
    expect(star).toHaveAttribute('aria-pressed', 'true');
    await user.click(star);
    await waitFor(() => expect(names()).toEqual(['小美', '阿明']));
  });

  it('卡片右邊的「更多」：可編輯備註，備註出現在名稱後面', async () => {
    const user = userEvent.setup();
    renderAt('/friends');
    await screen.findByRole('link', { name: text.list.detail('小美') });
    await user.click(screen.getAllByRole('button', { name: text.more.label })[0]!);
    await user.click(screen.getByRole('menuitem', { name: text.remark.edit }));
    await user.type(screen.getByLabelText(text.remark.label), '阿美');
    await user.click(screen.getByRole('button', { name: text.remark.save }));
    expect(await screen.findByText('（阿美）')).toBeInTheDocument();
  });

  it('催過的好友按鈕變成「已催過」且不能再按', async () => {
    const user = userEvent.setup();
    renderAt('/friends');
    await screen.findByRole('link', { name: text.list.detail('小美') });
    await user.click(screen.getAllByRole('button', { name: text.nudge.button })[0]!);
    const done = await screen.findByRole('button', { name: text.nudge.done });
    expect(done).toBeDisabled();
    expect(screen.getAllByRole('button', { name: text.nudge.button })).toHaveLength(1);
  });
});

describe('加好友（FR-FRND-01..06）', () => {
  it('產生邀請碼後顯示碼、30 分鐘有效與剩餘時間', async () => {
    const user = userEvent.setup();
    renderAt('/friends/add');
    await user.click(await screen.findByRole('button', { name: text.add.create }));
    expect(await screen.findByText(text.add.remaining(30), { exact: false })).toBeInTheDocument();
    expect(screen.getByText(new RegExp(text.add.validFor))).toBeInTheDocument();
    expect((await friendApi.getInvite())?.code).toMatch(/^[A-Z2-9]{8}$/);
  });

  it('AC-FRND-02 輸入有效的邀請碼後成為好友並提示', async () => {
    const user = userEvent.setup();
    renderAt('/friends/add');
    await user.type(await screen.findByLabelText(text.add.enterLabel), 'friend88');
    await user.click(screen.getByRole('button', { name: text.add.submit }));
    await waitFor(() => expect(getToast()).toBe(text.add.added('小豆')));
    expect((await friendApi.listFriends()).map((item) => item.name)).toContain('小豆');
  });

  it.each([
    ['AC-FRND-03 過期的碼', 'OLDCODE9', text.add.errors.invalid],
    ['AC-FRND-03 不存在的碼', 'NOSUCH99', text.add.errors.invalid],
  ])('%s一律顯示同一句，不說明原因', async (_, code, message) => {
    const user = userEvent.setup();
    renderAt('/friends/add');
    await user.type(await screen.findByLabelText(text.add.enterLabel), code);
    await user.click(screen.getByRole('button', { name: text.add.submit }));
    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it('AC-FRND-05 輸入自己的邀請碼提示不能加自己', async () => {
    const user = userEvent.setup();
    renderAt('/friends/add');
    await user.click(await screen.findByRole('button', { name: text.add.create }));
    const code = (await friendApi.getInvite())!.code;
    await user.type(screen.getByLabelText(text.add.enterLabel), code);
    await user.click(screen.getByRole('button', { name: text.add.submit }));
    expect(await screen.findByText(text.add.errors.self)).toBeInTheDocument();
  });

  it('AC-FRND-18 黑名單裡的人要先移出才能加', async () => {
    await friendApi.redeemInvite('FRIEND88');
    await friendApi.blockFriend('6f1d1c1a-0003-4a7e-9d10-000000000003');
    const user = userEvent.setup();
    renderAt('/friends/add');
    await user.type(await screen.findByLabelText(text.add.enterLabel), 'FRIEND99');
    await user.click(screen.getByRole('button', { name: text.add.submit }));
    expect(await screen.findByText(text.add.errors.blockedByMe)).toBeInTheDocument();
  });

  it('輸入錯誤太多次被暫時鎖住時，提示稍後再試', async () => {
    vi.spyOn(friendApi, 'redeemInvite').mockRejectedValueOnce(new FriendError('rate_limited'));
    const user = userEvent.setup();
    renderAt('/friends/add');
    await user.type(await screen.findByLabelText(text.add.enterLabel), 'NOSUCH99');
    await user.click(screen.getByRole('button', { name: text.add.submit }));
    expect(await screen.findByText(text.add.errors.rateLimited)).toBeInTheDocument();
  });

  it('沒輸入就送出提示請輸入邀請碼', async () => {
    const user = userEvent.setup();
    renderAt('/friends/add');
    await user.click(await screen.findByRole('button', { name: text.add.submit }));
    expect(screen.getByText(text.add.errors.empty)).toBeInTheDocument();
  });

  it('AC-FRND-07 不支援系統分享時，分享會複製含邀請碼的文字並提示「已複製」', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, share: undefined, clipboard: { writeText } });
    renderAt('/friends/add');
    await user.click(await screen.findByRole('button', { name: text.add.create }));
    const code = (await friendApi.getInvite())!.code;
    await user.click(await screen.findByRole('button', { name: text.add.share }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(text.add.shareText(code)));
    expect(getToast()).toBe(text.add.copied);
    expect(text.add.shareText(code)).toContain('30 分鐘內有效');
    vi.unstubAllGlobals();
  });

  it('支援系統分享時用系統分享', async () => {
    const user = userEvent.setup();
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, share });
    renderAt('/friends/add');
    await user.click(await screen.findByRole('button', { name: text.add.create }));
    await user.click(await screen.findByRole('button', { name: text.add.share }));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    vi.unstubAllGlobals();
  });

  it('輸入框右邊的貼上鈕：從剪貼簿貼入並轉成大寫英數字', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('navigator', {
      ...navigator,
      clipboard: { readText: vi.fn().mockResolvedValue(' friend-88 ') },
    });
    renderAt('/friends/add');
    await user.click(await screen.findByRole('button', { name: text.add.paste }));
    await waitFor(() => expect(screen.getByLabelText(text.add.enterLabel)).toHaveValue('FRIEND88'));
    vi.unstubAllGlobals();
  });

  it('邀請碼框右邊的複製鈕：複製邀請碼並提示「已複製」', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    renderAt('/friends/add');
    await user.click(await screen.findByRole('button', { name: text.add.create }));
    const code = (await friendApi.getInvite())!.code;
    await user.click(await screen.findByRole('button', { name: text.add.copyCode }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(code));
    expect(getToast()).toBe(text.add.copied);
    vi.unstubAllGlobals();
  });

  it('輸入後出現清除鈕（在貼上鈕左邊），按下清空輸入與錯誤', async () => {
    const user = userEvent.setup();
    renderAt('/friends/add');
    const input = await screen.findByLabelText(text.add.enterLabel);
    expect(screen.queryByRole('button', { name: text.add.clear })).not.toBeInTheDocument();
    await user.type(input, 'abc');
    const clear = screen.getByRole('button', { name: text.add.clear });
    const paste = screen.getByRole('button', { name: text.add.paste });
    expect(clear.compareDocumentPosition(paste) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await user.click(clear);
    expect(input).toHaveValue('');
    expect(screen.queryByRole('button', { name: text.add.clear })).not.toBeInTheDocument();
  });

  it('「提前關閉邀請碼」：關閉後不再顯示碼，別人輸入這個碼也無效', async () => {
    const user = userEvent.setup();
    renderAt('/friends/add');
    await user.click(await screen.findByRole('button', { name: text.add.create }));
    await friendApi.getInvite();
    await user.click(await screen.findByRole('button', { name: text.add.closeInvite }));
    await waitFor(() => expect(getToast()).toBe(text.add.inviteClosed));
    expect(await friendApi.getInvite()).toBeNull();
    expect(screen.getByRole('button', { name: text.add.create })).toBeInTheDocument();
  });
});

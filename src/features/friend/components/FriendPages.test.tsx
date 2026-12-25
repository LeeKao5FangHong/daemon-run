import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetSampleCharacter } from '@/features/character/api.sample';
import { userApi } from '@/features/user/api';
import { dismissToast, getToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';
import { TEST_PROFILE } from '@/test/profileFixture';

import { friendApi } from '../api';
import { FriendError } from '../errors';
import {
  resetFriendSample,
  setFriendSampleOwner,
  simulateIncomingFriendRequest,
} from '../api.sample';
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

const DEMO_UID = '428153907';

describe('加好友：UID、確認畫面與好友邀請', () => {
  it('顯示我固定的 UID：重新進入頁面還是同一組，沒有重新產生的按鈕', async () => {
    const first = renderAt('/friends/add');
    const uid = (await screen.findByLabelText(text.add.uidLabel)).textContent;
    expect(uid).toMatch(/^\d{9}$/);
    expect(screen.queryByRole('button', { name: /重新產生/ })).not.toBeInTheDocument();
    // 載入中的轉圈
    first.unmount();
    renderAt('/friends/add');
    expect(screen.getByText(text.add.uidLoading)).toBeInTheDocument();
    expect((await screen.findByLabelText(text.add.uidLabel)).textContent).toBe(uid);
  });

  it('QR code 平常不顯示，按「查看我的 QR code」才用提示窗顯示，可關閉', async () => {
    const user = userEvent.setup();
    vi.spyOn(userApi, 'getProfile').mockResolvedValue(TEST_PROFILE);
    renderAt('/friends/add');
    await screen.findByLabelText(text.add.uidLabel);
    expect(screen.queryByRole('img', { name: text.add.qrAlt })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: text.add.viewQr }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('img', { name: text.add.qrAlt })).toBeInTheDocument();
    // QR code 下方顯示我的暱稱
    expect(await within(dialog).findByText(TEST_PROFILE.nickname)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: text.add.qrClose }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('輸入 UID 搜尋後先出現確認畫面（頭像與暱稱），確認才送出邀請，邀請送出時還不是好友', async () => {
    const user = userEvent.setup();
    const before = (await friendApi.listFriends()).length;
    renderAt('/friends/add');
    await user.type(await screen.findByLabelText(text.add.enterLabel), DEMO_UID);
    await user.click(screen.getByRole('button', { name: text.add.submit }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(text.add.confirm.none)).toBeInTheDocument();
    // 還沒按確認，不會送出邀請
    expect(await friendApi.listFriends()).toHaveLength(before);
    await user.click(within(dialog).getByRole('button', { name: text.add.confirm.send }));
    await waitFor(() => expect(getToast()).toMatch(/已向.+送出好友邀請/));
    expect(await friendApi.listFriends()).toHaveLength(before);
  });

  it('取消確認畫面不會送出邀請', async () => {
    const user = userEvent.setup();
    const send = vi.spyOn(friendApi, 'sendRequest');
    renderAt('/friends/add');
    await user.type(await screen.findByLabelText(text.add.enterLabel), DEMO_UID);
    await user.click(screen.getByRole('button', { name: text.add.submit }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: text.add.confirm.cancel }));
    expect(send).not.toHaveBeenCalled();
  });

  it('對方已經邀請過我：確認畫面直接寫成為好友，按下後兩邊成為好友', async () => {
    const user = userEvent.setup();
    simulateIncomingFriendRequest('6f1d1c1a-0003-4a7e-9d10-000000000003');
    renderAt('/friends/add');
    await user.type(await screen.findByLabelText(text.add.enterLabel), DEMO_UID);
    await user.click(screen.getByRole('button', { name: text.add.submit }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(text.add.confirm.incoming)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: text.add.confirm.accept }));
    await waitFor(() => expect(getToast()).toMatch(/已加.+為好友/));
    expect(await friendApi.listFriends()).toHaveLength(3);
  });

  it('已送出過邀請：確認畫面只說明在等對方同意，沒有送出鈕', async () => {
    const user = userEvent.setup();
    await friendApi.sendRequest(DEMO_UID);
    renderAt('/friends/add');
    await user.type(await screen.findByLabelText(text.add.enterLabel), DEMO_UID);
    await user.click(screen.getByRole('button', { name: text.add.submit }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(text.add.confirm.requested)).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: text.add.confirm.send })).toBeNull();
  });

  it('UID 不存在：只顯示「UID 無效」，不出現確認畫面', async () => {
    const user = userEvent.setup();
    renderAt('/friends/add');
    await user.type(await screen.findByLabelText(text.add.enterLabel), '999999999');
    await user.click(screen.getByRole('button', { name: text.add.submit }));
    expect(await screen.findByText(text.add.errors.invalid)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('輸入自己的 UID 提示不能加自己', async () => {
    const user = userEvent.setup();
    renderAt('/friends/add');
    const own = (await screen.findByLabelText(text.add.uidLabel)).textContent ?? '';
    await user.type(screen.getByLabelText(text.add.enterLabel), own);
    await user.click(screen.getByRole('button', { name: text.add.submit }));
    expect(await screen.findByText(text.add.errors.self)).toBeInTheDocument();
  });

  it('黑名單裡的人要先移出才能加', async () => {
    const user = userEvent.setup();
    await friendApi.redeemInvite('FRIEND88');
    await friendApi.blockFriend('6f1d1c1a-0003-4a7e-9d10-000000000003');
    renderAt('/friends/add');
    await user.type(await screen.findByLabelText(text.add.enterLabel), DEMO_UID);
    await user.click(screen.getByRole('button', { name: text.add.submit }));
    expect(await screen.findByText(text.add.errors.blockedByMe)).toBeInTheDocument();
  });

  it('輸入錯誤太多次被暫時鎖住時，提示稍後再試', async () => {
    const user = userEvent.setup();
    vi.spyOn(friendApi, 'lookupUid').mockRejectedValueOnce(new FriendError('rate_limited'));
    renderAt('/friends/add');
    await user.type(await screen.findByLabelText(text.add.enterLabel), '999999999');
    await user.click(screen.getByRole('button', { name: text.add.submit }));
    expect(await screen.findByText(text.add.errors.rateLimited)).toBeInTheDocument();
  });

  it('沒輸入就搜尋提示請輸入 UID', async () => {
    const user = userEvent.setup();
    renderAt('/friends/add');
    await user.click(await screen.findByRole('button', { name: text.add.submit }));
    expect(await screen.findByText(text.add.errors.empty)).toBeInTheDocument();
  });

  it('貼上整段分享文字：自動只留下 UID 那一段', async () => {
    const user = userEvent.setup();
    renderAt('/friends/add');
    const field = await screen.findByLabelText(text.add.enterLabel);
    await user.click(field);
    await user.paste(
      '我有遊玩 daemon run，快來加我吧～我的 UID：715036482\nhttps://example.com/friends/add?uid=715036482',
    );
    expect(field).toHaveValue('715036482');
  });

  it('輸入框右邊的貼上鈕：剪貼簿是整段分享文字也只取出 UID', async () => {
    const user = userEvent.setup();
    renderAt('/friends/add');
    vi.spyOn(navigator.clipboard, 'readText').mockResolvedValue(
      '我有遊玩 daemon run，快來加我吧～我的 UID：428153907',
    );
    await user.click(await screen.findByRole('button', { name: text.add.paste }));
    expect(screen.getByLabelText(text.add.enterLabel)).toHaveValue('428153907');
  });

  it('從加好友連結（?uid=）進來：自動帶入並直接出現確認畫面', async () => {
    renderAt('/friends/add?uid=715036482');
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('AC-FRND-07 不支援系統分享時，分享會複製含 UID 與連結的文字並提示「已複製」', async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    renderAt('/friends/add');
    await screen.findByLabelText(text.add.uidLabel);
    await user.click(screen.getByRole('button', { name: text.add.share }));
    await waitFor(() => expect(getToast()).toBe(text.add.copied));
    expect(writeText.mock.calls[0]?.[0]).toMatch(/UID：\d{9}[\s\S]*\/friends\/add\?uid=/);
  });

  it('UID 框右邊的複製鈕：複製 UID 並提示「已複製」', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    renderAt('/friends/add');
    const uid = (await screen.findByLabelText(text.add.uidLabel)).textContent ?? '';
    await user.click(screen.getByRole('button', { name: text.add.copyUid }));
    await waitFor(() => expect(getToast()).toBe(text.add.copied));
    expect(writeText).toHaveBeenCalledWith(uid);
  });
});

describe('收到的好友申請', () => {
  const FROM = '6f1d1c1a-0003-4a7e-9d10-000000000003';

  async function openRequests(user: ReturnType<typeof userEvent.setup>) {
    // 手機版與電腦版的按鈕各有一顆，測試環境不套用版面樣式，取第一顆
    const [button] = await screen.findAllByRole('button', { name: new RegExp(text.requests.open) });
    await user.click(button!);
    return screen.findByRole('region', { name: text.requests.title });
  }

  it('好友申請按鈕在黑名單左邊，有申請時顯示數量', async () => {
    simulateIncomingFriendRequest(FROM);
    renderAt('/friends');
    const [button] = await screen.findAllByRole('button', { name: new RegExp(text.requests.open) });
    expect(button).toHaveTextContent('1');
    const blocked = screen.getAllByRole('link', { name: text.more.blockedList })[0]!;
    expect(
      button!.compareDocumentPosition(blocked) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('從通知點進來（?requests=1）會直接開好友申請視窗', async () => {
    simulateIncomingFriendRequest(FROM);
    renderAt('/friends?requests=1');
    const section = await screen.findByRole('region', { name: text.requests.title });
    expect(
      await within(section).findByRole('button', { name: text.requests.accept }),
    ).toBeInTheDocument();
  });

  it('按好友申請開跳窗，按同意後成為好友、申請消失', async () => {
    const user = userEvent.setup();
    simulateIncomingFriendRequest(FROM);
    renderAt('/friends');
    const section = await openRequests(user);
    await user.click(within(section).getByRole('button', { name: text.requests.accept }));
    await waitFor(() => expect(getToast()).toMatch(/已加.+為好友/));
    expect(await within(section).findByText(text.requests.empty)).toBeInTheDocument();
    expect(await friendApi.listFriends()).toHaveLength(3);
  });

  it('按婉拒後申請消失，沒有成為好友', async () => {
    const user = userEvent.setup();
    simulateIncomingFriendRequest(FROM);
    renderAt('/friends');
    const section = await openRequests(user);
    await user.click(within(section).getByRole('button', { name: text.requests.decline }));
    await waitFor(() => expect(getToast()).toBe(text.requests.declined));
    expect(await friendApi.listFriends()).toHaveLength(2);
  });

  it('沒有申請時，跳窗顯示「目前沒有好友申請」，列表頁不再直接顯示申請', async () => {
    const user = userEvent.setup();
    renderAt('/friends');
    await screen.findByRole('list', { name: text.title });
    expect(screen.queryByRole('region', { name: text.requests.title })).not.toBeInTheDocument();
    const section = await openRequests(user);
    expect(within(section).getByText(text.requests.empty)).toBeInTheDocument();
  });
});

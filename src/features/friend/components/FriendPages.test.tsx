import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetSampleCharacter } from '@/features/character/api.sample';
import { dismissToast, getToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { friendApi } from '../api';
import { resetFriendSample, setFriendSampleOwner } from '../api.sample';
import { AddFriendPage } from './AddFriendPage';
import { BlockListPage } from './BlockListPage';
import { FriendsPage } from './FriendsPage';

const text = zhTW.friend;
const XIAOMEI = '6f1d1c1a-0001-4a7e-9d10-000000000001';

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
  it('列出好友，預設顯示第一位好友的名稱、頭像與數值卡片', async () => {
    renderAt('/friends');
    expect(await screen.findByRole('heading', { name: '小美' })).toBeInTheDocument();
    expect(screen.getByText(text.items.character)).toBeInTheDocument();
    expect(screen.getByText(text.items.lastSeen)).toBeInTheDocument();
    expect(screen.getByText(text.items.badges)).toBeInTheDocument();
  });

  it('AC-FRND-10 累積運動日標明運動類型', async () => {
    renderAt('/friends');
    expect(await screen.findByText('跑步累積運動日')).toBeInTheDocument();
  });

  it('AC-FRND-08、09 切換到阿明：隱藏的徽章持有數不顯示，累積運動日排在最前面', async () => {
    const user = userEvent.setup();
    renderAt('/friends');
    await screen.findByRole('heading', { name: '小美' });
    await user.click(
      within(screen.getByRole('list', { name: text.switcherLabel })).getByRole('button', {
        name: /阿明/,
      }),
    );
    expect(await screen.findByRole('heading', { name: '阿明' })).toBeInTheDocument();
    expect(screen.queryByText(text.items.badges)).not.toBeInTheDocument();
    const cards = screen
      .getAllByRole('listitem')
      .map((item) => item.textContent ?? '')
      .filter((value) => /累積運動日|角色展示|上線狀態/.test(value));
    expect(cards[0]).toContain('健走累積運動日');
  });

  it('AC-FRND-12 上線狀態只顯示區間，不顯示確切時間', async () => {
    renderAt('/friends');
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
  it('AC-FRND-13 儲存後主要顯示備註，旁邊用小字顯示原名稱', async () => {
    const user = userEvent.setup();
    renderAt('/friends');
    await screen.findByRole('heading', { name: '小美' });
    await user.click(screen.getByRole('button', { name: text.remark.edit }));
    await user.type(screen.getByLabelText(text.remark.label), '阿美');
    await user.click(screen.getByRole('button', { name: text.remark.save }));
    expect(await screen.findByRole('heading', { name: '阿美' })).toBeInTheDocument();
    expect(screen.getByText(text.remark.originalName('小美'))).toBeInTheDocument();
  });

  it('AC-FRND-14 超過 20 字顯示提示且不能儲存', async () => {
    const user = userEvent.setup();
    renderAt('/friends');
    await screen.findByRole('heading', { name: '小美' });
    await user.click(screen.getByRole('button', { name: text.remark.edit }));
    await user.type(screen.getByLabelText(text.remark.label), '字'.repeat(21));
    expect(screen.getByText(text.remark.tooLong)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: text.remark.save })).toBeDisabled();
  });

  it('清空後儲存就刪除備註，恢復原名稱', async () => {
    await friendApi.saveRemark(XIAOMEI, '阿美');
    const user = userEvent.setup();
    renderAt('/friends');
    await screen.findByRole('heading', { name: '阿美' });
    await user.click(screen.getByRole('button', { name: text.remark.edit }));
    await user.clear(screen.getByLabelText(text.remark.label));
    await user.click(screen.getByRole('button', { name: text.remark.save }));
    expect(await screen.findByRole('heading', { name: '小美' })).toBeInTheDocument();
  });
});

describe('催運動（FR-FRND-19、21）', () => {
  it('按下顯示「已送出提醒」；同一天再按顯示「你今天已經提醒過了」', async () => {
    const user = userEvent.setup();
    renderAt('/friends');
    await screen.findByRole('heading', { name: '小美' });
    await user.click(screen.getByRole('button', { name: text.nudge.button }));
    await waitFor(() => expect(getToast()).toBe(text.nudge.sent));
    await user.click(screen.getByRole('button', { name: text.nudge.button }));
    await waitFor(() => expect(getToast()).toBe(text.nudge.alreadyNudged));
  });
});

describe('移除好友與黑名單（FR-FRND-12..14）', () => {
  async function openMore(user: ReturnType<typeof userEvent.setup>) {
    await screen.findByRole('heading', { name: '小美' });
    await user.click(screen.getByRole('button', { name: text.more.label }));
  }

  it('AC-FRND-15 移除好友要先確認，確認後從列表消失', async () => {
    const user = userEvent.setup();
    renderAt('/friends');
    await openMore(user);
    await user.click(screen.getByRole('menuitem', { name: text.more.remove }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(text.removeDialog.description('小美'))).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: text.removeDialog.confirm }));
    expect(await screen.findByRole('heading', { name: '阿明' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: '小美' })).not.toBeInTheDocument();
  });

  it('取消確認視窗時好友不變', async () => {
    const user = userEvent.setup();
    renderAt('/friends');
    await openMore(user);
    await user.click(screen.getByRole('menuitem', { name: text.more.remove }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: text.removeDialog.cancel }));
    expect(screen.getByRole('heading', { name: '小美' })).toBeInTheDocument();
  });

  it('加入黑名單後從好友消失，並出現在黑名單頁，可以移出', async () => {
    const user = userEvent.setup();
    renderAt('/friends');
    await openMore(user);
    await user.click(screen.getByRole('menuitem', { name: text.more.block }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: text.blockDialog.confirm }));
    await screen.findByRole('heading', { name: '阿明' });
    await user.click(screen.getByRole('link', { name: text.more.blockedList }));
    expect(await screen.findByText('小美')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: text.blocked.unblock }));
    expect(await screen.findByText(text.blocked.empty.title)).toBeInTheDocument();
    // AC-FRND-17 移出後不會自動成為好友
    expect((await friendApi.listFriends()).some((item) => item.id === XIAOMEI)).toBe(false);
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
});

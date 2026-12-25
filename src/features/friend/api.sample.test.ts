import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_DISPLAY_ITEMS, INVITE_VALID_MS } from '@/types/api/friends';

import { FriendError } from './errors';
import { resetFriendSample, sampleFriendApi as api, setFriendSampleOwner } from './api.sample';

const XIAOMEI = '6f1d1c1a-0001-4a7e-9d10-000000000001';
const XIAODOU = '6f1d1c1a-0003-4a7e-9d10-000000000003';

async function codeOf(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return error instanceof FriendError ? error.code : 'other';
  }
  return 'none';
}

beforeEach(() => {
  localStorage.clear();
  setFriendSampleOwner(undefined);
  resetFriendSample();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('邀請碼（FR-FRND-01..05）', () => {
  it('AC-FRND-02 建立後 29 分鐘內可以使用範例碼加好友，兩邊都看得到', async () => {
    vi.useFakeTimers();
    const friend = await api.redeemInvite('friend88');
    expect(friend.name).toBe('小豆');
    expect((await api.listFriends()).map((item) => item.id)).toContain(XIAODOU);
  });

  it('AC-FRND-01 自己的邀請碼 30 分鐘後失效', async () => {
    vi.useFakeTimers();
    const invite = await api.createInvite();
    expect(invite.expiresAt - Date.now()).toBe(INVITE_VALID_MS);
    vi.advanceTimersByTime(INVITE_VALID_MS - 1000);
    expect(await api.getInvite()).not.toBeNull();
    vi.advanceTimersByTime(2000);
    expect(await api.getInvite()).toBeNull();
  });

  it('AC-FRND-04 再產生新碼時舊碼立刻失效', async () => {
    const first = await api.createInvite();
    const second = await api.createInvite();
    expect(second.code).not.toBe(first.code);
    expect((await api.getInvite())?.code).toBe(second.code);
  });

  it('邀請碼是 8 碼、不含容易混淆的字元', async () => {
    const { code } = await api.createInvite();
    expect(code).toMatch(/^[A-HJKMNP-Z2-9]{8}$/);
  });

  it('AC-FRND-05 輸入自己的邀請碼不能加自己', async () => {
    const { code } = await api.createInvite();
    expect(await codeOf(api.redeemInvite(code))).toBe('self');
  });

  it('AC-FRND-03 過期、已使用、不存在的碼一律是 invalid', async () => {
    expect(await codeOf(api.redeemInvite('OLDCODE9'))).toBe('invalid');
    expect(await codeOf(api.redeemInvite('NOSUCH99'))).toBe('invalid');
    await api.redeemInvite('FRIEND88');
    await api.removeFriend(XIAODOU);
    expect(await codeOf(api.redeemInvite('FRIEND88'))).toBe('invalid');
  });

  it('FR-FRND-04 已經是好友時提示，不重複加', async () => {
    await api.redeemInvite('FRIEND88');
    expect(await codeOf(api.redeemInvite('FRIEND99'))).toBe('already_friend');
    expect((await api.listFriends()).filter((item) => item.id === XIAODOU)).toHaveLength(1);
  });

  it('AC-FRND-18 黑名單裡有這個人時，要先移出才能加', async () => {
    await api.redeemInvite('FRIEND88');
    await api.blockFriend(XIAODOU);
    expect(await codeOf(api.redeemInvite('FRIEND99'))).toBe('blocked_by_me');
    await api.unblock(XIAODOU);
    expect(await codeOf(api.redeemInvite('FRIEND99'))).toBe('none');
  });
});

describe('備註（FR-FRND-11）', () => {
  it('AC-FRND-13 儲存後只有自己的好友資料帶備註，清空就刪除', async () => {
    await api.saveRemark(XIAOMEI, '阿美');
    expect((await api.listFriends()).find((item) => item.id === XIAOMEI)?.remark).toBe('阿美');
    await api.saveRemark(XIAOMEI, '   ');
    expect((await api.listFriends()).find((item) => item.id === XIAOMEI)?.remark).toBeNull();
  });

  it('AC-FRND-14 超過 20 字被拒絕', async () => {
    expect(await codeOf(api.saveRemark(XIAOMEI, '字'.repeat(21)))).toBe('remark_too_long');
    expect(await codeOf(api.saveRemark(XIAOMEI, '字'.repeat(20)))).toBe('none');
  });
});

describe('移除與黑名單（FR-FRND-12..14）', () => {
  it('AC-FRND-15 移除好友後從列表消失，備註一併刪除', async () => {
    await api.saveRemark(XIAOMEI, '阿美');
    await api.removeFriend(XIAOMEI);
    expect((await api.listFriends()).some((item) => item.id === XIAOMEI)).toBe(false);
    expect(await api.listBlocked()).toEqual([]);
  });

  it('加入黑名單同時移除好友，並保留備註方便辨認', async () => {
    await api.saveRemark(XIAOMEI, '阿美');
    await api.blockFriend(XIAOMEI);
    expect((await api.listFriends()).some((item) => item.id === XIAOMEI)).toBe(false);
    const blocked = await api.listBlocked();
    expect(blocked.map((item) => [item.name, item.remark])).toEqual([['小美', '阿美']]);
  });

  it('AC-FRND-17 移出黑名單不會自動恢復好友', async () => {
    await api.blockFriend(XIAOMEI);
    await api.unblock(XIAOMEI);
    expect(await api.listBlocked()).toEqual([]);
    expect((await api.listFriends()).some((item) => item.id === XIAOMEI)).toBe(false);
  });
});

describe('催運動（FR-FRND-19、21）', () => {
  it('AC-FRND-21 同一位好友一天只能提醒一次，隔天可以再提醒', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-23T09:00:00'));
    expect(await api.nudge(XIAOMEI)).toBe('sent');
    expect(await api.nudge(XIAOMEI)).toBe('already_nudged');
    vi.setSystemTime(new Date('2026-12-24T09:00:00'));
    expect(await api.nudge(XIAOMEI)).toBe('sent');
  });

  it('不同好友各自計次', async () => {
    expect(await api.nudge(XIAOMEI)).toBe('sent');
    expect(await api.nudge('6f1d1c1a-0002-4a7e-9d10-000000000002')).toBe('sent');
  });

  it('不是好友不能提醒', async () => {
    expect(await codeOf(api.nudge(XIAODOU))).toBe('not_found');
  });
});

describe('個人狀態（FR-FRND-15..18）', () => {
  it('預設值為跑步與預設順序，儲存後下次讀到相同內容', async () => {
    const initial = await api.getMyDisplay();
    expect(initial.activityType).toBe('run');
    expect(initial.items).toEqual(DEFAULT_DISPLAY_ITEMS);
    const next = {
      activityType: 'walk' as const,
      period: 'night' as const,
      showcaseBadgeIds: ['first-walk'],
      items: [
        { key: 'activeDays' as const, visible: true },
        { key: 'character' as const, visible: false },
        { key: 'badges' as const, visible: true },
        { key: 'outfits' as const, visible: true },
      ],
    };
    await api.saveMyDisplay(next);
    expect(await api.getMyDisplay()).toEqual(next);
  });
});

describe('提示小窗用的提醒', () => {
  it('取走後清空，不會重複顯示', async () => {
    const { simulateIncomingNudge } = await import('./api.sample');
    simulateIncomingNudge(XIAOMEI);
    const first = await api.takeIncomingNudges();
    expect(first.map((item) => item.fromName)).toEqual(['小美']);
    expect(await api.takeIncomingNudges()).toEqual([]);
  });
});

describe('好友卡片只含展示的項目（NFR-FRND-01）', () => {
  it('AC-FRND-08 阿明隱藏徽章持有數，順序依他排的', async () => {
    const list = await api.listFriends();
    const mingming = list.find((item) => item.name === '阿明')!;
    expect(mingming.items).toEqual(['activeDays', 'character', 'outfits']);
    expect(mingming.badgeCount).toBeUndefined();
  });

  it('AC-FRND-10、11 小豆騎車累積運動日不含隱藏與刪除的紀錄', async () => {
    await api.redeemInvite('FRIEND88');
    const friend = (await api.listFriends()).find((item) => item.id === XIAODOU)!;
    expect(friend.activityType).toBe('ride');
    expect(friend.activeDays).toBe(5);
    expect(friend.lastSeen).toBe('longAgo');
  });

  it('舊版存的展示設定沒有時段欄位：讀取時補成白天', async () => {
    const saved = {
      display: {
        activityType: 'walk',
        items: DEFAULT_DISPLAY_ITEMS.map((item) => ({ ...item })),
      },
    };
    localStorage.setItem('daemon-run:friend-sample:v5', JSON.stringify(saved));
    // 換帳號會重新從儲存讀取
    setFriendSampleOwner('someone-else');
    setFriendSampleOwner(undefined);
    expect((await api.getMyDisplay()).period).toBe('day');
  });
});

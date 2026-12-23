import {
  DEFAULT_DISPLAY_ITEMS,
  INVITE_CODE_CHARS,
  INVITE_CODE_LENGTH,
  INVITE_VALID_MS,
  MAX_FRIENDS,
  remarkSchema,
  type BlockedUser,
  type DisplayItem,
  type Friend,
  type FriendLook,
  type IncomingNudge,
  type Invite,
  type NudgeResult,
  type ProfileDisplay,
} from '@/types/api/friends';
import type { ActivityType } from '@/types/enums';

import type { FriendApi, MyStats } from './api';
import { FriendError } from './errors';
import { toFriend, type ActivityDay, type FriendSource } from './rules';

// 範例資料：後端（好友系統的後端 issue）完成前，好友、備註、黑名單、邀請碼與個人狀態按帳號存在這台裝置的 localStorage。
// 對方是內建的範例使用者，不是真人，所以不能跨帳號互動；數值與規則照 docs/specs/09-friend/friend.md，暫定值見該規格。

const DAY_MS = 24 * 60 * 60 * 1000;
const now = () => Date.now();

const look = (colorId: string, hatId: string | null = null): FriendLook => ({
  colorId,
  faceId: null,
  hatId,
  accessoryId: null,
});

// 從今天往前 N 天的運動紀錄日期
function daysAgo(count: number, type: ActivityType, extra: Partial<ActivityDay> = {}): ActivityDay {
  const date = new Date(now() - count * DAY_MS);
  const localDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return { localDate, type, isHidden: false, isDeleted: false, ...extra };
}

const items = (...order: Array<[DisplayItem['key'], boolean]>): DisplayItem[] =>
  order.map(([key, visible]) => ({ key, visible }));

// 內建的範例使用者；活動日期在查詢時才換算，所以是函式
function seeds(): FriendSource[] {
  return [
    {
      id: '6f1d1c1a-0001-4a7e-9d10-000000000001',
      name: '小美',
      look: look('default'),
      activityType: 'run',
      items: [...DEFAULT_DISPLAY_ITEMS],
      lastSeenAt: now() - 2 * 60 * 60 * 1000,
      badgeCount: 7,
      activities: [0, 1, 2, 4, 5, 8, 9, 10, 15].map((d) => daysAgo(d, 'run')),
    },
    {
      id: '6f1d1c1a-0002-4a7e-9d10-000000000002',
      name: '阿明',
      look: look('sun'),
      activityType: 'walk',
      // 隱藏徽章持有數，累積運動日排在最前面
      items: items(
        ['activeDays', true],
        ['character', true],
        ['lastSeen', true],
        ['badges', false],
      ),
      lastSeenAt: now() - 2 * DAY_MS,
      badgeCount: 3,
      activities: [1, 2, 3, 6, 7].map((d) => daysAgo(d, 'walk')),
    },
    {
      id: '6f1d1c1a-0003-4a7e-9d10-000000000003',
      name: '小豆',
      look: look('default', 'cap'),
      activityType: 'ride',
      items: [...DEFAULT_DISPLAY_ITEMS],
      lastSeenAt: now() - 10 * DAY_MS,
      badgeCount: 12,
      activities: [
        ...[11, 12, 13, 20, 21].map((d) => daysAgo(d, 'ride')),
        // 隱藏與刪除的紀錄不計入累積運動日
        daysAgo(14, 'ride', { isHidden: true }),
        daysAgo(15, 'ride', { isDeleted: true }),
      ],
    },
    {
      id: '6f1d1c1a-0004-4a7e-9d10-000000000004',
      name: '大雄',
      look: look('sun'),
      activityType: 'walk',
      items: [...DEFAULT_DISPLAY_ITEMS],
      lastSeenAt: null,
      badgeCount: 0,
      activities: [],
    },
  ];
}

// 範例邀請碼：模擬「對方剛產生的碼」，讓畫面可以完整操作
const DEMO_INVITES: Record<string, { userId: string; isExpired: boolean }> = {
  FRIEND88: { userId: '6f1d1c1a-0003-4a7e-9d10-000000000003', isExpired: false },
  FRIEND99: { userId: '6f1d1c1a-0003-4a7e-9d10-000000000003', isExpired: false },
  BIGBOY99: { userId: '6f1d1c1a-0004-4a7e-9d10-000000000004', isExpired: false },
  OLDCODE9: { userId: '6f1d1c1a-0003-4a7e-9d10-000000000003', isExpired: true },
};

type SampleState = {
  friends: Array<{ id: string; remark: string | null }>;
  blocked: Array<{ id: string; remark: string | null }>;
  invite: Invite | null;
  usedDemoCodes: string[];
  // 好友 id → 最後一次提醒的日期（YYYY-MM-DD，一天一次）
  nudgedOn: Record<string, string>;
  display: ProfileDisplay;
  incoming: IncomingNudge[];
};

const STORAGE_KEY = 'daemon-run:friend-sample:v1';

const initialState = (): SampleState => ({
  friends: [
    { id: '6f1d1c1a-0001-4a7e-9d10-000000000001', remark: null },
    { id: '6f1d1c1a-0002-4a7e-9d10-000000000002', remark: null },
  ],
  blocked: [],
  invite: null,
  usedDemoCodes: [],
  nudgedOn: {},
  display: { activityType: 'run', items: DEFAULT_DISPLAY_ITEMS.map((item) => ({ ...item })) },
  incoming: [],
});

let ownerId: string | undefined;
const storageKey = () => (ownerId ? `${STORAGE_KEY}:${ownerId}` : STORAGE_KEY);
let state: SampleState = load();

// 切換成這個帳號的資料；後端接上後由登入憑證決定，這支就不需要了
export function setFriendSampleOwner(userId: string | undefined) {
  if (userId === ownerId) return;
  ownerId = userId;
  state = load();
}

function load(): SampleState {
  try {
    const saved = localStorage.getItem(storageKey());
    if (saved) return { ...initialState(), ...(JSON.parse(saved) as Partial<SampleState>) };
  } catch {
    // 讀不到（隱私模式、壞掉的內容）就從預設開始
  }
  return initialState();
}

function persist() {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(state));
  } catch {
    // 無法寫入時只在這次開啟期間有效
  }
}

// 測試用：回到初始狀態
export function resetFriendSample() {
  state = initialState();
  persist();
}

const today = () => {
  const date = new Date(now());
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const seedOf = (id: string) => seeds().find((seed) => seed.id === id);

function friendOf(id: string): Friend {
  const seed = seedOf(id);
  if (!seed) throw new FriendError('not_found');
  const entry = state.friends.find((item) => item.id === id);
  return toFriend(seed, entry?.remark ?? null, now());
}

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(INVITE_CODE_LENGTH));
  return Array.from(bytes, (byte) => INVITE_CODE_CHARS[byte % INVITE_CODE_CHARS.length]).join('');
}

const currentInvite = (): Invite | null =>
  state.invite && state.invite.expiresAt > now() ? state.invite : null;

// 開發時模擬「被好友提醒」，讓提示小窗可以看到；正式後端由通知取代
export function simulateIncomingNudge(friendId?: string) {
  const seed = (friendId ? seedOf(friendId) : undefined) ?? seeds()[0]!;
  state.incoming.push({ id: crypto.randomUUID(), fromName: seed.name, fromLook: seed.look });
  persist();
}

export const sampleFriendApi: FriendApi = {
  async listFriends() {
    return state.friends.map((entry) => friendOf(entry.id));
  },

  async listBlocked() {
    return state.blocked.flatMap((entry): BlockedUser[] => {
      const seed = seedOf(entry.id);
      return seed ? [{ id: seed.id, name: seed.name, remark: entry.remark, look: seed.look }] : [];
    });
  },

  async getInvite() {
    return currentInvite();
  },

  async createInvite() {
    // 產生新碼時舊碼立刻失效
    state.invite = { code: randomCode(), expiresAt: now() + INVITE_VALID_MS };
    persist();
    return state.invite;
  },

  async redeemInvite(rawCode) {
    const code = rawCode.trim().toUpperCase();
    const own = currentInvite();
    if (own && own.code === code) throw new FriendError('self');
    const demo = DEMO_INVITES[code];
    // 不存在、過期、已被使用，一律是 invalid（FR-FRND-03）
    if (!demo || demo.isExpired || state.usedDemoCodes.includes(code)) {
      throw new FriendError('invalid');
    }
    if (state.blocked.some((entry) => entry.id === demo.userId)) {
      throw new FriendError('blocked_by_me');
    }
    if (state.friends.some((entry) => entry.id === demo.userId)) {
      throw new FriendError('already_friend');
    }
    if (state.friends.length >= MAX_FRIENDS) throw new FriendError('full');
    state.usedDemoCodes.push(code);
    state.friends.push({ id: demo.userId, remark: null });
    persist();
    return friendOf(demo.userId);
  },

  async removeFriend(friendId) {
    state.friends = state.friends.filter((entry) => entry.id !== friendId);
    delete state.nudgedOn[friendId];
    persist();
  },

  async blockFriend(friendId) {
    const entry = state.friends.find((item) => item.id === friendId);
    if (!entry) throw new FriendError('not_found');
    // 加入黑名單同時移除好友；備註保留，方便在黑名單看出是誰
    state.friends = state.friends.filter((item) => item.id !== friendId);
    state.blocked.push({ id: friendId, remark: entry.remark });
    persist();
  },

  async unblock(userId) {
    // 移出黑名單不會自動成為好友（FR-FRND-14）
    state.blocked = state.blocked.filter((entry) => entry.id !== userId);
    persist();
  },

  async saveRemark(friendId, remark) {
    const parsed = remarkSchema.safeParse(remark);
    if (!parsed.success) throw new FriendError('remark_too_long');
    const entry = state.friends.find((item) => item.id === friendId);
    if (!entry) throw new FriendError('not_found');
    entry.remark = parsed.data === '' ? null : parsed.data;
    persist();
  },

  async nudge(friendId): Promise<NudgeResult> {
    if (!state.friends.some((entry) => entry.id === friendId)) throw new FriendError('not_found');
    // 一天最多提醒同一位好友一次；對方今天已運動或關閉提醒時仍回 sent 並計次，不洩漏對方的狀態
    if (state.nudgedOn[friendId] === today()) return 'already_nudged';
    state.nudgedOn[friendId] = today();
    persist();
    return 'sent';
  },

  async getMyDisplay() {
    return state.display;
  },

  async saveMyDisplay(display) {
    state.display = display;
    persist();
    return state.display;
  },

  async getMyStats(): Promise<MyStats> {
    // 範例數字，真正的值由後端依紀錄與徽章計算
    return { badgeCount: 5, activeDays: { walk: 9, run: 12, ride: 3 } };
  },

  async takeIncomingNudges() {
    const list = state.incoming;
    state.incoming = [];
    if (list.length > 0) persist();
    return list;
  },
};

import type { ActivityType } from '@/types/enums';
import type {
  DisplayItem,
  DisplayKey,
  Friend,
  FriendLook,
  LastSeenBucket,
  ScenePeriod,
} from '@/types/api/friends';

// 好友系統的規則（docs/specs/09-friend/friend.md）。不依賴畫面與儲存，後端完成後可以搬過去共用。

const DAY_MS = 24 * 60 * 60 * 1000;

// 看的人所在時區的當天 YYYY-MM-DD
function localDay(timestamp: number, timeZone?: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(timestamp);
}

/**
 * 上線狀態區間（FR-FRND-09，切點暫定）：今天上線、3 天內（含昨天到 3 天前）、更久以前、尚未上線。
 * 只給區間，不給確切時間。
 */
export function lastSeenBucket(
  lastSeenAt: number | null,
  now: number,
  timeZone?: string,
): LastSeenBucket {
  if (lastSeenAt === null) return 'never';
  if (localDay(lastSeenAt, timeZone) === localDay(now, timeZone)) return 'today';
  // 往前 3 個日曆日以內都算「3 天內」
  for (let back = 1; back <= 3; back += 1) {
    if (localDay(lastSeenAt, timeZone) === localDay(now - back * DAY_MS, timeZone)) {
      return 'within3days';
    }
  }
  return 'longAgo';
}

export type ActivityDay = {
  localDate: string;
  type: ActivityType;
  isHidden: boolean;
  isDeleted: boolean;
};

/** 累積運動日（FR-FRND-10）：所選類型、未隱藏也未刪除的紀錄的不重複日期數 */
export function countActiveDays(activities: readonly ActivityDay[], type: ActivityType): number {
  return new Set(
    activities
      .filter((item) => item.type === type && !item.isHidden && !item.isDeleted)
      .map((item) => item.localDate),
  ).size;
}

export type FriendSource = {
  id: string;
  name: string;
  look: FriendLook;
  activityType: ActivityType;
  period: ScenePeriod;
  items: readonly DisplayItem[];
  lastSeenAt: number | null;
  outfitCount: number;
  showcaseBadgeIds: readonly string[];
  badgeCount: number;
  activities: readonly ActivityDay[];
};

/**
 * 依對方的展示設定組出好友卡片（NFR-FRND-01）：隱藏的項目對應的欄位不放進回傳值，
 * items 只含顯示的項目、順序依對方排好的順序。
 */
/** 還沒補上「最愛」與「今天已催過」的好友卡片，這兩項由儲存端決定 */
export type FriendBase = Omit<Friend, 'isFavorite' | 'isNudgedToday'>;

export function toFriend(
  source: FriendSource,
  remark: string | null,
  now: number,
  timeZone?: string,
): FriendBase {
  const visible: DisplayKey[] = source.items.filter((item) => item.visible).map((item) => item.key);
  const friend: FriendBase = {
    id: source.id,
    name: source.name,
    remark,
    look: source.look,
    activityType: source.activityType,
    period: source.period,
    items: visible,
    // 上線狀態固定顯示（只給區間，FR-FRND-09），不是展示項目
    lastSeen: lastSeenBucket(source.lastSeenAt, now, timeZone),
  };
  if (visible.includes('outfits')) friend.outfitCount = source.outfitCount;
  if (visible.includes('badgeShowcase')) friend.showcaseBadgeIds = [...source.showcaseBadgeIds];
  if (visible.includes('badges')) friend.badgeCount = source.badgeCount;
  if (visible.includes('activeDays')) {
    friend.activeDays = countActiveDays(source.activities, source.activityType);
  }
  return friend;
}

/** 把第 from 個移到第 to 個的位置；超出範圍或沒變就原樣回傳（FR-FRND-18 的上移、下移與拖曳共用） */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  if (from === to || from < 0 || to < 0 || from >= next.length || to >= next.length) return next;
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved!);
  return next;
}

// 固定的範例資料，只在後端完成前使用；串接 Supabase 時移除
import type { ActivityType } from '@/types/activity';

import { ApiError } from '@/lib/apiError';

import type { ActivityApi } from './api';
import type { ActivitySummary, Mood, SortKey, Tag } from './types';

const PAGE_SIZE = 20;

const TAGS: Tag[] = [
  { id: 'tag-morning', name: '晨跑' },
  { id: 'tag-interval', name: '間歇' },
  { id: 'tag-commute', name: '通勤' },
];

type SampleActivity = ActivitySummary & { tagIds: string[] };

const TYPES: ActivityType[] = ['run', 'walk', 'ride'];
const TITLES = { run: '黃昏的跑步', walk: '白天的健走', ride: '白天的自行車' };
const SPEED_MPS = { run: 2.5, walk: 1.4, ride: 5 };
const KCAL = { run: 257.6, walk: 129.2, ride: 320.4 };
const MOODS: (Mood | null)[] = ['happy', 'neutral', 'sad', null];
const TAG_SETS = [['tag-morning'], [], ['tag-interval'], [], ['tag-commute']];
// 第 6、14 筆是隱藏紀錄
const HIDDEN_INDEXES = new Set([5, 13]);

const FIRST_START = Date.parse('2026-12-04T23:30:00Z');
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const DURATION_SEC = 1920;

// 由新到舊排列
const ACTIVITIES: SampleActivity[] = Array.from({ length: 67 }, (_, index) => {
  const type = TYPES[index % TYPES.length];
  // 每天 3 筆（間隔 2 小時），圖鑑的日期分區才看得出由左到右
  const startedAt = FIRST_START - Math.floor(index / 3) * DAY_MS - (index % 3) * 2 * HOUR_MS;
  // 保留一筆沒有距離的手動紀錄，畫面可看到「—」
  const hasDistance = index !== 4;

  return {
    id: `sample-${index + 1}`,
    type,
    startedAt,
    endedAt: startedAt + DURATION_SEC * 1000,
    distanceM: hasDistance ? SPEED_MPS[type] * DURATION_SEC : null,
    avgSpeedMps: hasDistance ? SPEED_MPS[type] : null,
    kcal: KCAL[type],
    isHidden: HIDDEN_INDEXES.has(index),
    title: index === 2 ? '標題很長很長很長很長很長很長很長的一次騎乘' : TITLES[type],
    mood: MOODS[index % MOODS.length],
    tagIds: TAG_SETS[index % TAG_SETS.length],
  };
});

type Order = { valueOf: (item: ActivitySummary) => number | null; ascending: boolean };

const ORDERS: Record<SortKey, Order> = {
  default: { valueOf: (item) => item.startedAt, ascending: false },
  startAsc: { valueOf: (item) => item.startedAt, ascending: true },
  kcalDesc: { valueOf: (item) => item.kcal, ascending: false },
  kcalAsc: { valueOf: (item) => item.kcal, ascending: true },
  speedDesc: { valueOf: (item) => item.avgSpeedMps, ascending: false },
  speedAsc: { valueOf: (item) => item.avgSpeedMps, ascending: true },
};

// 沒有數值的排最後；同值依開始時間新到舊
function compareBy({ valueOf, ascending }: Order) {
  return (a: ActivitySummary, b: ActivitySummary) => {
    const left = valueOf(a);
    const right = valueOf(b);
    if (left === null || right === null) {
      return Number(left === null) - Number(right === null) || b.startedAt - a.startedAt;
    }
    return (ascending ? left - right : right - left) || b.startedAt - a.startedAt;
  };
}

// 只在記憶體標記，重新整理後恢復
const deletedIds = new Set<string>();

// 依排序方式排列（不改動傳入的陣列）；獨立出來方便用指定數值測試
export function sortActivities<T extends ActivitySummary>(items: T[], sort: SortKey) {
  return items.toSorted(compareBy(ORDERS[sort]));
}

// 網址加 ?mock=loading（慢 3 秒）、empty（沒有紀錄）、error（載入失敗）可預覽各種畫面；
// 只用於範例資料，接上 Supabase 時移除
const SLOW_MS = 3000;

async function applyMock(cursor: string | null) {
  // 只模擬第一批，之後的批次照常
  if (cursor !== null) return false;
  const mock = new URLSearchParams(globalThis.location?.search).get('mock');
  if (mock === 'loading') await new Promise((resolve) => setTimeout(resolve, SLOW_MS));
  if (mock === 'error') throw new ApiError(0, 'network');
  return mock === 'empty';
}

export const sampleActivityApi: ActivityApi = {
  async getActivities({ type, tagIds, includeHidden, sort, cursor }) {
    if (await applyMock(cursor)) return { items: [], nextCursor: null };
    // 先排序再分批，順序才會跨批次成立
    const matched = ACTIVITIES.filter(
      (activity) =>
        !deletedIds.has(activity.id) &&
        (includeHidden || !activity.isHidden) &&
        (type === null || activity.type === type) &&
        (tagIds.length === 0 || activity.tagIds.some((id) => tagIds.includes(id))),
    );
    const sorted = sortActivities(matched, sort);
    // 游標是上一批最後一筆的 id
    const start = cursor === null ? 0 : sorted.findIndex((item) => item.id === cursor) + 1;
    const page = sorted.slice(start, start + PAGE_SIZE);
    const hasMore = start + PAGE_SIZE < sorted.length;

    return {
      items: page.map(({ tagIds: _tagIds, ...summary }) => summary),
      nextCursor: hasMore ? page[page.length - 1].id : null,
    };
  },
  async deleteActivities(ids) {
    ids.forEach((id) => deletedIds.add(id));
  },
  async getTags() {
    return TAGS;
  },
};

// 固定的範例資料，只在後端完成前使用；串接 Supabase 時移除
import type { ActivityType } from '@/types/activity';

import { ApiError } from '@/lib/apiError';
import { DAY_MS, toParts } from '@/lib/taipeiTime';

import type { ActivityApi } from './api';
import type {
  ActivityDetail,
  ActivityEdit,
  FieldChange,
  ActivityFilters,
  NewActivity,
  ActivitySource,
  ActivitySegment,
  ActivitySummary,
  KcalBreakdownRow,
  RoutePoint,
  Mood,
  SortKey,
  Tag,
} from './types';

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
const HOUR_MS = 3_600_000;
const DURATION_SEC = 1920;

// 範例資料的時區固定台灣
function taipeiDate(at: number): string {
  const { year, month, day } = toParts(at);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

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
    movingSec: DURATION_SEC,
    localDate: taipeiDate(startedAt),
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
  distanceDesc: { valueOf: (item) => item.distanceM, ascending: false },
  distanceAsc: { valueOf: (item) => item.distanceM, ascending: true },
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

// 各類型的熱量明細，小計加總與 KCAL 相差不超過 1 大卡；跑步照規格範例（體重 60 kg）
const WEIGHT_KG = 60;
const BREAKDOWN: Record<ActivityType, KcalBreakdownRow[]> = {
  run: [
    { minKmh: null, maxKmh: 9, met: 8, durationSec: 1200, kcal: 160 },
    { minKmh: 9, maxKmh: 12, met: 9.8, durationSec: 600, kcal: 97.6 },
  ],
  walk: [
    { minKmh: null, maxKmh: 4, met: 3, durationSec: 600, kcal: 30 },
    { minKmh: 4, maxKmh: 6, met: 4.5, durationSec: 1320, kcal: 99.2 },
  ],
  ride: [
    { minKmh: null, maxKmh: 15, met: 5.8, durationSec: 600, kcal: 58 },
    { minKmh: 15, maxKmh: 20, met: 11.9, durationSec: 1320, kcal: 262.4 },
  ],
};
const SOURCES: ActivitySource[] = ['healthkit', 'gpx', 'manual', 'web_gps'];
const NOTES = ['補水充足，後半段有點喘', null, '涼爽的好天氣'];
const ASCENT_M: Record<ActivityType, number | null> = { run: 35.4, walk: 12.8, ride: null };

// 第 1 筆跑步有一段超速，第 4 筆跑步有一段閒置（各 120 秒，未計入），其餘全部計入
function segmentsOf(index: number, startedAt: number, type: ActivityType): ActivitySegment[] {
  const at = (sec: number) => startedAt + sec * 1000;
  const skipped = index === 0 ? 'over_speed' : index === 3 ? 'idle' : null;
  if (type !== 'run' || skipped === null) {
    return [
      { idx: 1, startAt: at(0), endAt: at(600), status: 'counted' },
      { idx: 2, startAt: at(600), endAt: at(DURATION_SEC), status: 'counted' },
    ];
  }
  return [
    { idx: 1, startAt: at(0), endAt: at(1200), status: 'counted' },
    { idx: 2, startAt: at(1200), endAt: at(1320), status: skipped },
    { idx: 3, startAt: at(1320), endAt: at(DURATION_SEC), status: 'counted' },
  ];
}

// 假軌跡：以台北河濱一帶為中心，沿幾個轉折點內插；每筆紀錄略為平移，地圖上看得出差異。
// 接上 Supabase 後由後端的軌跡點取代
const ROUTE_ORIGIN = { lat: 25.0868, lng: 121.5226 };
const ROUTE_CORNERS: [number, number][] = [
  [0, 0],
  [0, 3],
  [2, 3],
  [2, 1.5],
  [4, 1.5],
  [4, 0.3],
  [6, 0.3],
];
const ROUTE_STEP_DEG = 0.0011;
const POINTS_PER_LEG = 6;

function routeOf(index: number): RoutePoint[] {
  const shift = (index % 7) * 0.0006;
  const at = ([x, y]: [number, number]) => ({
    lat: ROUTE_ORIGIN.lat + x * ROUTE_STEP_DEG + shift,
    lng: ROUTE_ORIGIN.lng + y * ROUTE_STEP_DEG - shift,
  });
  return ROUTE_CORNERS.flatMap((from, leg) => {
    const to = ROUTE_CORNERS[leg + 1];
    if (!to) return [];
    return Array.from({ length: POINTS_PER_LEG }, (_, step) => {
      const ratio = step / POINTS_PER_LEG;
      return at([from[0] + (to[0] - from[0]) * ratio, from[1] + (to[1] - from[1]) * ratio]);
    });
  }).concat(at(ROUTE_CORNERS[ROUTE_CORNERS.length - 1]));
}

// 在這次執行中建立或編輯過的紀錄詳情，重新整理後恢復
type DetailExtra = Omit<ActivityDetail, keyof ActivitySummary | 'tagNames' | 'version' | 'edits'>;
const overrides = new Map<string, DetailExtra>();
let createdCount = 0;

let tagCount = 0;

function tagIdsOf(names: string[]) {
  return names.map((name) => {
    const found = TAGS.find((tag) => tag.name === name);
    if (found) return found.id;
    tagCount += 1;
    const tag = { id: `tag-new-${tagCount}`, name };
    TAGS.push(tag);
    return tag.id;
  });
}

// 假裝後端：熱量與速度依範例紀錄的每秒熱量推算
function calculated({ type, startedAt, endedAt, distanceM }: NewActivity) {
  const durationSec = (endedAt - startedAt) / 1000;
  return {
    avgSpeedMps: distanceM === null ? null : distanceM / durationSec,
    kcal: (KCAL[type] * durationSec) / DURATION_SEC,
  };
}

// 熱量明細依時間比例放大，加總才會等於熱量
function calculatedDetail({ type, startedAt, endedAt }: NewActivity) {
  const durationSec = (endedAt - startedAt) / 1000;
  const scale = durationSec / DURATION_SEC;
  return {
    movingSec: durationSec,
    weightKg: WEIGHT_KG,
    kcalBreakdown: BREAKDOWN[type].map((row) => ({
      ...row,
      durationSec: row.durationSec * scale,
      kcal: row.kcal * scale,
    })),
    segments: [{ idx: 1, startAt: startedAt, endAt: endedAt, status: 'counted' as const }],
  };
}

function summaryFields({ title, type, startedAt, endedAt, distanceM, mood }: NewActivity) {
  return {
    title,
    type,
    startedAt,
    endedAt,
    movingSec: (endedAt - startedAt) / 1000,
    localDate: taipeiDate(startedAt),
    distanceM,
    mood,
  };
}

// 手動建立的紀錄沒有軌跡與爬升
function addActivity(input: NewActivity): string {
  createdCount += 1;
  const id = `new-${createdCount}`;
  ACTIVITIES.push({
    ...summaryFields(input),
    ...calculated(input),
    id,
    isHidden: false,
    tagIds: tagIdsOf(input.tagNames),
  });
  overrides.set(id, {
    ...calculatedDetail(input),
    note: input.note,
    source: input.source,
    route: null,
    ascentM: input.ascentM ?? null,
  });
  return id;
}

function detailOf(index: number): ActivityDetail {
  const { tagIds, ...summary } = ACTIVITIES[index];
  const tagNames = TAGS.filter((tag) => tagIds.includes(tag.id)).map((tag) => tag.name);
  const extra = overrides.get(summary.id) ?? {
    note: NOTES[index % NOTES.length],
    source: SOURCES[index % SOURCES.length],
    route: SOURCES[index % SOURCES.length] === 'manual' ? null : routeOf(index),
    movingSec: DURATION_SEC,
    ascentM: ASCENT_M[summary.type],
    weightKg: WEIGHT_KG,
    kcalBreakdown: BREAKDOWN[summary.type],
    segments: segmentsOf(index, summary.startedAt, summary.type),
  };
  const version = versions.get(summary.id) ?? 1;
  return { ...summary, ...extra, tagNames, version, edits: edits.get(summary.id) ?? [] };
}

const versions = new Map<string, number>();
const edits = new Map<string, ActivityEdit[]>();
// 隱藏中改了類型或時間、還沒重算的紀錄
const pendingRecalc = new Set<string>();
// 只在記憶體標記，重新整理後恢復
const deletedAt = new Map<string, number>();
const RETENTION_MS = 30 * DAY_MS;
let editCount = 0;

// 每次編修、隱藏、刪除、還原都記一筆，版本加 1（FR-EDIT-05）
function logEdit(id: string, changes: FieldChange[]) {
  editCount += 1;
  const edit = { id: `edit-${editCount}`, editedAt: Date.now(), changes };
  edits.set(id, [edit, ...(edits.get(id) ?? [])]);
  versions.set(id, (versions.get(id) ?? 1) + 1);
}

function findIndex(id: string) {
  const found = ACTIVITIES.findIndex((item) => item.id === id);
  // 已刪除與找不到一樣回 404
  if (found === -1 || deletedAt.has(id)) throw new ApiError(404, 'not_found');
  return found;
}

function checkVersion(id: string, version: number) {
  if ((versions.get(id) ?? 1) !== version) throw new ApiError(409, 'conflict');
}

const RECALC_FIELDS = ['type', 'startedAt', 'endedAt'];
const TRACK_FIELDS = ['startedAt', 'endedAt', 'distanceM', 'ascentM'];
const EDIT_FIELDS = ['title', 'type', ...TRACK_FIELDS, 'note', 'mood', 'tagNames'] as const;

function changesBetween(before: ActivityDetail, input: NewActivity): FieldChange[] {
  return (EDIT_FIELDS as readonly (keyof NewActivity & keyof ActivityDetail)[]).flatMap((field) => {
    const next = input[field];
    const same =
      field === 'tagNames'
        ? JSON.stringify(before.tagNames.toSorted()) === JSON.stringify(input.tagNames.toSorted())
        : next === undefined || next === before[field];
    return same ? [] : [{ field, before: before[field], after: next }];
  });
}

function editActivity(index: number, input: NewActivity) {
  const before = detailOf(index);
  const changes = changesBetween(before, input);
  if (changes.length === 0) return;
  const changed = changes.map((change) => change.field);
  // GPS 與匯入紀錄由軌跡計算的欄位不能改（FR-EDIT-02）
  if (before.source !== 'manual' && changed.some((field) => TRACK_FIELDS.includes(field))) {
    throw new ApiError(422, 'field_read_only');
  }
  const needsRecalc = changed.some((field) => RECALC_FIELDS.includes(field));
  // 隱藏中的紀錄先不重算，取消隱藏時再算
  const isRecalculated = needsRecalc && !before.isHidden;
  if (needsRecalc && before.isHidden) pendingRecalc.add(before.id);

  ACTIVITIES[index] = {
    ...ACTIVITIES[index],
    ...summaryFields(input),
    ...(needsRecalc || changed.includes('distanceM') ? calculated(input) : {}),
    ...(isRecalculated ? {} : { kcal: before.kcal }),
    tagIds: tagIdsOf(input.tagNames),
  };
  const { route, ascentM, source, movingSec, weightKg, kcalBreakdown, segments } = before;
  overrides.set(before.id, {
    route,
    source,
    movingSec,
    weightKg,
    kcalBreakdown,
    segments,
    ...(isRecalculated ? calculatedDetail(input) : {}),
    ascentM: input.ascentM === undefined ? ascentM : input.ascentM,
    note: input.note,
  });
  logEdit(before.id, changes);
}

function recalculate(index: number) {
  const current = detailOf(index);
  const input = { ...current, tagNames: current.tagNames };
  ACTIVITIES[index] = { ...ACTIVITIES[index], ...calculated(input) };
  const { route, source, ascentM, note } = current;
  overrides.set(current.id, { route, source, ascentM, note, ...calculatedDetail(input) });
}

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

function matches(activity: SampleActivity, filters: ActivityFilters) {
  const { types, tagIds, moods, includeHidden, minDistanceM, maxDistanceM, fromDay, toDay } =
    filters;
  const raw = filters.keyword.trim().toLowerCase();
  // # 開頭只比對標籤
  const isTagSearch = raw.startsWith('#');
  // 可以一次搜尋多個標籤（#a #b）：符合任一個就列入
  const keywords = isTagSearch
    ? raw
        .split(/\s+/)
        .map((word) => word.replace(/^#/, ''))
        .filter(Boolean)
    : [raw];
  const keyword = keywords.join('');
  const names = TAGS.filter((tag) => activity.tagIds.includes(tag.id)).map((tag) => tag.name);
  const { distanceM, startedAt, mood } = activity;

  return (
    (includeHidden || !activity.isHidden) &&
    (keyword === '' ||
      (isTagSearch ? names : [activity.title, ...names]).some((text) =>
        keywords.some((word) => text.toLowerCase().includes(word)),
      )) &&
    (types.length === 0 || types.includes(activity.type)) &&
    (tagIds.length === 0 || activity.tagIds.some((id) => tagIds.includes(id))) &&
    (moods.length === 0 || (mood !== null && moods.includes(mood))) &&
    // 有距離條件時，沒有距離的紀錄不列入
    (minDistanceM === null || (distanceM !== null && distanceM >= minDistanceM)) &&
    (maxDistanceM === null || (distanceM !== null && distanceM <= maxDistanceM)) &&
    (fromDay === null || startedAt >= fromDay) &&
    (toDay === null || startedAt < toDay + DAY_MS)
  );
}

export const sampleActivityApi: ActivityApi = {
  async getActivities({ sort, cursor, deleted = false, ...filters }) {
    if (await applyMock(cursor)) return { items: [], nextCursor: null };
    // 先排序再分批，順序才會跨批次成立
    const now = Date.now();
    const matched = ACTIVITIES.filter((activity) => {
      const at = deletedAt.get(activity.id);
      const isKept = at !== undefined && now - at < RETENTION_MS;
      return (deleted ? isKept : at === undefined) && matches(activity, filters);
    });
    const sorted = sortActivities(matched, sort);
    // 游標是上一批最後一筆的 id
    const start = cursor === null ? 0 : sorted.findIndex((item) => item.id === cursor) + 1;
    const page = sorted.slice(start, start + PAGE_SIZE);
    const hasMore = start + PAGE_SIZE < sorted.length;

    return {
      items: page.map(({ tagIds: _tagIds, ...summary }) => {
        const at = deletedAt.get(summary.id);
        return deleted && at !== undefined
          ? { ...summary, remainingDays: Math.ceil((at + RETENTION_MS - now) / DAY_MS) }
          : summary;
      }),
      nextCursor: hasMore ? page[page.length - 1].id : null,
    };
  },
  async getActivity(id) {
    return detailOf(findIndex(id));
  },
  async updateActivity(id, input, version) {
    const index = findIndex(id);
    checkVersion(id, version);
    editActivity(index, input);
  },
  async setHidden(id, isHidden, version) {
    const index = findIndex(id);
    checkVersion(id, version);
    const before = ACTIVITIES[index].isHidden;
    if (before === isHidden) return;
    ACTIVITIES[index] = { ...ACTIVITIES[index], isHidden };
    if (!isHidden && pendingRecalc.delete(id)) recalculate(index);
    logEdit(id, [{ field: 'hidden', before, after: isHidden }]);
  },
  async deleteActivities(ids) {
    const now = Date.now();
    ids.forEach((id) => {
      if (deletedAt.has(id)) return;
      deletedAt.set(id, now);
      logEdit(id, [{ field: 'deletedAt', before: null, after: now }]);
    });
  },
  async restoreActivities(ids) {
    const now = Date.now();
    // 先全部檢查，有一筆不能還原就都不還原
    ids.forEach((id) => {
      const at = deletedAt.get(id);
      if (at === undefined || now - at >= RETENTION_MS) throw new ApiError(404, 'not_found');
    });
    ids.forEach((id) => {
      const at = deletedAt.get(id);
      deletedAt.delete(id);
      logEdit(id, [{ field: 'deletedAt', before: at, after: null }]);
    });
  },
  async createTag(name) {
    const id = tagIdsOf([name])[0]!;
    return { id, name };
  },

  async deleteTag(tagId) {
    const found = TAGS.findIndex((tag) => tag.id === tagId);
    if (found === -1) return;
    TAGS.splice(found, 1);
    ACTIVITIES.forEach((activity, index) => {
      const tagIds = activity.tagIds.filter((item) => item !== tagId);
      ACTIVITIES[index] = { ...activity, tagIds };
    });
  },
  async getMaxDistanceM() {
    return Math.max(
      0,
      ...ACTIVITIES.filter((item) => !deletedAt.has(item.id)).map((item) => item.distanceM ?? 0),
    );
  },
  // 範例資料不判斷破紀錄與徽章；需要時在測試以 vi.spyOn 指定
  async createActivity(input) {
    const activityId = addActivity(input);
    // 示意：固定回「第一次紀錄」、該運動的「第一次」和聖誕節徽章，讓結算頁有東西可播；實際由後端判斷
    const badges = ['first-record', `first-${input.type}`, 'christmas-2026'].map((badgeId) => ({
      badgeId,
      action: 'grant' as const,
    }));
    // 荷包蛋由後端判斷，範例不發
    const coins = { items: [], isTooOld: false };
    return {
      activityId,
      kcal: calculated(input).kcal,
      brokenRecords: [],
      previousRecords: {},
      badges,
      coins,
    };
  },
  async getTags() {
    return TAGS;
  },
};

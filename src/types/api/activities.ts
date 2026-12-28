// /api/v1/activities 的請求與回應（FR-REC、FR-HIST、FR-DTL、FR-EDIT）。前後端共用。
// 回應不含任何努力值欄位（FR-EFF-05）。
import { z } from 'zod';

import {
  activitySourceSchema,
  activityTypeSchema,
  endReasonSchema,
  moodSchema,
  segmentStatusSchema,
  snapshotReasonSchema,
  type ActivityType,
  type Mood,
} from '../enums.ts';
import { coinRewardSchema, noCoinReward } from './character.ts';
import {
  charCount,
  epochMsSchema,
  localDateSchema,
  pageQuerySchema,
  uuidSchema,
} from './common.ts';

/** FR-REC-04：未滿 10 分鐘的紀錄不能儲存（ParamSet 的 minDurationSec） */
export const MIN_DURATION_SEC = 600;

/** FR-REC-22：GPS 即時紀錄單筆最長 12 小時（開始到結束，含暫停） */
export const MAX_RECORDING_SEC = 12 * 60 * 60;

/** GPS 上傳的軌跡點數上限：12 小時每秒一點為 43,200 點，留兩倍以上空間 */
export const MAX_TRACK_POINTS = 100_000;

/** FR-REC-13：標題上限 120 字（以 Unicode 字元計算，與資料庫的 char_length 相同） */
export const MAX_TITLE_LENGTH = 120;
/** FR-REC-15：標籤名稱上限 20 字 */
export const MAX_TAG_NAME_LENGTH = 20;

/** 備註上限 500 字（暫定，規格沒寫；防止塞入過長內容） */
export const MAX_NOTE_LENGTH = 500;

/** 備註：最多 500 字，以 Unicode 字元計 */
export const noteSchema = z
  .string()
  .refine((value) => charCount(value) <= MAX_NOTE_LENGTH)
  .describe('最多 500 字');

/** 標題：去掉前後空白後 1–120 字（FR-REC-13、FR-EDIT-11） */
export const titleSchema = z
  .string()
  .trim()
  .min(1)
  .refine((value) => charCount(value) <= MAX_TITLE_LENGTH)
  .describe('1–120 字（去掉前後空白後計算）');

/** 標籤名稱：去掉前後空白後 1–20 字（FR-REC-15） */
export const tagNameSchema = z
  .string()
  .trim()
  .min(1)
  .refine((value) => charCount(value) <= MAX_TAG_NAME_LENGTH)
  .describe('1–20 字（去掉前後空白後計算）');

const ACTIVITY_TYPE_TITLE: Record<ActivityType, string> = {
  walk: '健走',
  run: '跑步',
  ride: '自行車',
};

/**
 * 預設標題「{時段}的{活動類型}」（02-activity/README.md「預設標題」）：依開始時間在紀錄時區的當地時間判斷時段，
 * 含下限、不含上限——白天 07:00–15:30、黃昏 15:30–19:00、夜晚 19:00–07:00。前後端共用
 * （64-align-member-api design.md「預設標題在前後端共用同一個函式」）。
 */
export function defaultActivityTitle(type: ActivityType, startedAtMs: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(startedAtMs));
  const value = (unit: 'hour' | 'minute') =>
    Number(parts.find((part) => part.type === unit)?.value);
  const minutes = value('hour') * 60 + value('minute');
  const period =
    minutes >= 7 * 60 && minutes < 15 * 60 + 30
      ? '白天'
      : minutes >= 15 * 60 + 30 && minutes < 19 * 60
        ? '黃昏'
        : '夜晚';
  return `${period}的${ACTIVITY_TYPE_TITLE[type]}`;
}

const tagIdsSchema = z.array(uuidSchema).describe('本人的標籤 id；別人的標籤回傳 invalid_request');

const distanceMSchema = z.number().nonnegative().nullable();
const ascentMSchema = z.number().nonnegative().nullable();

// ---------- 寫入 ----------

export const createManualActivityRequestSchema = z.object({
  type: activityTypeSchema,
  startedAt: epochMsSchema,
  elapsedSec: z.number().int().positive().describe('時長（秒），至少 600'),
  distanceM: distanceMSchema.optional(),
  ascentM: ascentMSchema.optional(),
  note: noteSchema.nullable().optional(),
  title: titleSchema.optional().describe('沒帶時存預設標題（FR-REC-13）'),
  mood: moodSchema.nullable().optional(),
  tagIds: tagIdsSchema.optional(),
});
export type CreateManualActivityRequest = z.infer<typeof createManualActivityRequestSchema>;

/** multipart/form-data：給 OpenAPI 文件與前端組表單用；伺服器另外讀檔案內容 */
export const importGpxRequestSchema = z.object({
  file: z.any().meta({ type: 'string', format: 'binary' }).describe('GPX 檔，最大 20 MB'),
  type: activityTypeSchema,
  confirmDuplicate: z
    .enum(['true', 'false'])
    .optional()
    .describe('回傳 possible_duplicate 後，使用者確認仍要匯入時帶 "true"'),
  title: z.string().optional().describe('1–120 字；沒帶時存預設標題（FR-REC-13）'),
  mood: moodSchema.optional(),
  tagIds: z.string().optional().describe('以逗號分隔的本人標籤 id'),
});

/** 暫停時段（FR-REC-17），epoch 毫秒 */
export const pauseSchema = z.object({ from: epochMsSchema, to: epochMsSchema });
export type Pause = z.infer<typeof pauseSchema>;

const nullableColumn = (schema: z.ZodNumber) => z.array(schema.nullable()).max(MAX_TRACK_POINTS);

/** 欄式軌跡：7 個陣列等長，t 不遞減（02-activity/README.md TrackPoint、shared/import-mapping.md） */
export const gpsTrackSchema = z
  .object({
    t: z.array(epochMsSchema).min(2).max(MAX_TRACK_POINTS),
    lat: z.array(z.number().min(-90).max(90)),
    lon: z.array(z.number().min(-180).max(180)),
    altM: nullableColumn(z.number()),
    hAccM: nullableColumn(z.number().nonnegative().lt(1000)),
    vAccM: nullableColumn(z.number().nonnegative().lt(1000)),
    // 四捨五入到 2 位後寫入 max_speed_mps numeric(6,3)，上限取 999.99 才不會進位成 1000
    speedMps: nullableColumn(z.number().nonnegative().max(999.99)),
  })
  .refine(
    (track) =>
      [track.lat, track.lon, track.altM, track.hAccM, track.vAccM, track.speedMps].every(
        (column) => column.length === track.t.length,
      ),
    { message: '每一欄的長度要與 t 相同' },
  )
  .refine((track) => track.t.every((t, i) => i === 0 || t >= track.t[i - 1]), {
    message: 't 不可遞減',
  })
  .describe(
    '欄式軌跡，每個陣列一欄、索引相同為同一點。經緯度 7 位小數，高度、精度 1 位，速度 2 位（NFR-REC-06）；沒有值時為 null',
  );

/** POST /activities/gps：結束 GPS 即時紀錄時一次上傳（FR-REC-16） */
export const createGpsActivityRequestSchema = z.object({
  id: uuidSchema.describe(
    '開始紀錄時以 crypto.randomUUID() 產生；重送同一個 id 回傳已建立的紀錄（FR-REC-21）',
  ),
  type: activityTypeSchema,
  startedAt: epochMsSchema,
  endedAt: epochMsSchema.describe('晚於 startedAt，最多 12 小時（FR-REC-22）'),
  endReason: endReasonSchema.describe(
    'idle_auto 時 endedAt 為閒置開始時間，不可晚於最後一個定位點（FR-REC-19）',
  ),
  pauses: z
    .array(pauseSchema)
    .max(1000)
    .describe('暫停時段；沒有暫停為空陣列。不可重疊、須在紀錄範圍內（FR-REC-17）'),
  track: gpsTrackSchema,
  note: noteSchema.nullable().optional(),
  title: titleSchema.optional().describe('沒帶時存預設標題（FR-REC-13）'),
  mood: moodSchema.nullable().optional(),
  tagIds: tagIdsSchema.optional(),
});
export type CreateGpsActivityRequest = z.infer<typeof createGpsActivityRequestSchema>;

export const updateActivityRequestSchema = z.object({
  version: z.number().int().positive().describe('讀到的紀錄版本；已被改過時回傳 conflict'),
  changes: z
    .object({
      type: activityTypeSchema,
      startedAt: epochMsSchema,
      elapsedSec: z.number().int().positive(),
      distanceM: distanceMSchema,
      ascentM: ascentMSchema,
      note: noteSchema.nullable(),
      title: titleSchema,
      mood: moodSchema.nullable(),
      tagIds: tagIdsSchema,
    })
    .partial()
    .strict()
    .describe(
      '只能改手動紀錄的時間、時長、距離、爬升；類型、備註、標題、心情、標籤每種紀錄都能改。改標題、心情、標籤不重算（FR-EDIT-11）',
    ),
});
export type UpdateActivityRequest = z.infer<typeof updateActivityRequestSchema>;

export const activityStateActionSchema = z.enum(['hide', 'unhide', 'delete', 'restore']);
export type ActivityStateAction = z.infer<typeof activityStateActionSchema>;

export const activityStateRequestSchema = z.object({
  version: z.number().int().positive().describe('讀到的紀錄版本；已被改過時回傳 conflict'),
});
export type ActivityStateRequest = z.infer<typeof activityStateRequestSchema>;

export const brokenRecordSchema = z.enum([
  'longestDistance',
  'longestDuration',
  'largestAscent',
  'fastest5kRun',
  'longestStreak',
]);
export type BrokenRecord = z.infer<typeof brokenRecordSchema>;

/** 打破紀錄之前的舊數值（距離、爬升為公尺，時間、5 公里為秒，持續週數為週）；只列出打破的項目 */
export const previousRecordsSchema = z.partialRecord(brokenRecordSchema, z.number());
export type PreviousRecords = z.infer<typeof previousRecordsSchema>;

export const badgeGrantSchema = z.object({
  badgeId: uuidSchema,
  action: z.enum(['grant', 'revoke']),
});
export type BadgeGrant = z.infer<typeof badgeGrantSchema>;

export const createdActivityResponseSchema = z.object({
  activityId: uuidSchema,
  version: z.number().int(),
  kcal: z.number(),
  brokenRecords: z.array(brokenRecordSchema).describe('這筆打破的個人紀錄（FR-TRD-05）'),
  previousRecords: previousRecordsSchema
    .optional()
    .describe('打破的那幾項在這筆之前的舊數值，結果畫面並列顯示'),
  badges: z.array(badgeGrantSchema),
  // 舊版回應沒有 coins，前端當成沒有獎勵
  coins: coinRewardSchema.default(noCoinReward),
});
export type CreatedActivityResponse = z.infer<typeof createdActivityResponseSchema>;

export const changedActivityResponseSchema = z.object({
  activityId: uuidSchema,
  version: z.number().int(),
  kcal: z.number().nullable().describe('重算後的熱量；沒有變更或沒有重算時為 null'),
  badges: z.array(badgeGrantSchema),
});
export type ChangedActivityResponse = z.infer<typeof changedActivityResponseSchema>;

// ---------- 讀取 ----------

/** 排序（FR-HIST-15）：default 為日期由新到舊 */
export const activitySortSchema = z.enum([
  'default',
  'startAsc',
  'distanceDesc',
  'distanceAsc',
  'kcalDesc',
  'kcalAsc',
]);
export type ActivitySort = z.infer<typeof activitySortSchema>;

const ACTIVITY_TYPE_LIST = /^(walk|run|ride)(,(walk|run|ride))*$/;
const MOOD_LIST = /^(happy|neutral|sad)(,(happy|neutral|sad))*$/;

/** 逗號分隔的字串拆成陣列；沒帶或空字串時為 undefined */
function splitList(value: string | undefined): string[] | undefined {
  if (value === undefined || value === '') return undefined;
  return value.split(',');
}

/** types 與舊參數 type 合併、去除重複（FR-HIST-03）；兩者都沒帶時不篩選 */
export function parseTypesParam(
  types: string | undefined,
  type: ActivityType | undefined,
): ActivityType[] | undefined {
  const list = [...(splitList(types) ?? []), ...(type ? [type] : [])];
  if (list.length === 0) return undefined;
  return [...new Set(list.map((item) => activityTypeSchema.parse(item)))];
}

/** 逗號分隔的心情（FR-HIST-13）；沒帶時不篩選 */
export function parseMoodsParam(moods: string | undefined): Mood[] | undefined {
  const list = splitList(moods);
  return list && [...new Set(list.map((item) => moodSchema.parse(item)))];
}

const distanceQuerySchema = z.coerce.number().nonnegative().optional();

/** 列表與「最近刪除」共用的條件（FR-HIST-03、04、06、08、12～16、FR-EDIT-13） */
export const activityListQuerySchema = pageQuerySchema.extend({
  keyword: z
    .string()
    .max(200)
    .optional()
    .describe('比對標題與標籤名稱，不分大小寫、部分符合；# 開頭只比對標籤名稱（FR-HIST-12）'),
  types: z
    .string()
    .regex(ACTIVITY_TYPE_LIST)
    .optional()
    .describe('以逗號分隔的活動類型（walk,run,ride），符合任一（FR-HIST-03）'),
  type: activityTypeSchema.optional().describe('舊參數：單一活動類型，與 types 合併'),
  moods: z
    .string()
    .regex(MOOD_LIST)
    .optional()
    .describe(
      '以逗號分隔的心情（happy,neutral,sad），符合任一；沒有心情的紀錄不列入（FR-HIST-13）',
    ),
  includeHidden: z.enum(['true', 'false']).optional().describe('"true" 時包含已隱藏的紀錄'),
  tagIds: z.string().optional().describe('以逗號分隔的標籤 id；回傳有任一標籤的紀錄（FR-HIST-08）'),
  minDistanceM: distanceQuerySchema.describe(
    '距離下限（公尺），含；有距離條件時沒有距離的紀錄不列入（FR-HIST-14）',
  ),
  maxDistanceM: distanceQuerySchema.describe('距離上限（公尺），含（FR-HIST-14）'),
  fromDate: localDateSchema.optional().describe('開始日期（使用者時區），含（FR-HIST-06）'),
  toDate: localDateSchema.optional().describe('結束日期（使用者時區），含（FR-HIST-06）'),
  sort: activitySortSchema
    .default('default')
    .describe(
      '排序；沒有排序用數值的紀錄排最後，同值依開始時間新到舊。cursor 只能用在產生它的排序（FR-HIST-15）',
    ),
});
export type ActivityListQuery = z.input<typeof activityListQuerySchema>;
export type ParsedActivityListQuery = z.output<typeof activityListQuerySchema>;

export const activitySummarySchema = z.object({
  id: uuidSchema,
  version: z.number().int(),
  type: activityTypeSchema,
  source: activitySourceSchema,
  startedAt: epochMsSchema,
  endedAt: epochMsSchema.nullable(),
  localDate: localDateSchema,
  elapsedSec: z.number().int(),
  movingSec: z.number().int(),
  distanceM: z.number().nullable(),
  ascentM: z.number().nullable(),
  avgSpeedMps: z.number().nullable(),
  kcal: z.number(),
  hasTrack: z.boolean(),
  hidden: z.boolean(),
  editedAt: epochMsSchema.nullable(),
  note: z.string().nullable(),
  title: z.string(),
  mood: moodSchema.nullable(),
});
export type ActivitySummary = z.infer<typeof activitySummarySchema>;

export const activityListResponseSchema = z.object({
  items: z.array(activitySummarySchema),
  nextCursor: z.string().nullable(),
});
export type ActivityListResponse = z.infer<typeof activityListResponseSchema>;

export const deletedActivitySchema = activitySummarySchema.extend({
  deletedAt: epochMsSchema,
  remainingDays: z.number().int().min(0).max(30).describe('還能還原的天數（FR-EDIT-08）'),
});
export type DeletedActivity = z.infer<typeof deletedActivitySchema>;

export const deletedActivityListResponseSchema = z.object({
  items: z.array(deletedActivitySchema),
  nextCursor: z.string().nullable(),
});
export type DeletedActivityListResponse = z.infer<typeof deletedActivityListResponseSchema>;

/** 最長距離（FR-HIST-14）：未刪除（含已隱藏）的紀錄中最長的距離，沒有時為 0 */
export const maxDistanceResponseSchema = z.object({
  maxDistanceM: z.number().nonnegative().describe('公尺'),
});
export type MaxDistanceResponse = z.infer<typeof maxDistanceResponseSchema>;

/** FR-EDIT-10：一次最多處理的紀錄數 */
export const MAX_BATCH_IDS = 100;

/** 批次刪除與還原：不帶版本號（FR-EDIT-08、10） */
export const batchActivitiesRequestSchema = z.object({
  ids: z
    .array(uuidSchema)
    .min(1)
    .max(MAX_BATCH_IDS)
    .describe('紀錄 id，1–100 個；重複的只處理一次'),
});
export type BatchActivitiesRequest = z.infer<typeof batchActivitiesRequestSchema>;

export const batchActivitiesResponseSchema = z.object({
  activityIds: z
    .array(uuidSchema)
    .describe('實際變更的紀錄 id；批次刪除略過已刪除的、批次還原略過未刪除的'),
});
export type BatchActivitiesResponse = z.infer<typeof batchActivitiesResponseSchema>;

export const kcalBreakdownRowSchema = z.object({
  minKmh: z.number().describe('速度區間下限（含）'),
  maxKmh: z.number().nullable().describe('速度區間上限（不含）；null 表示沒有上限'),
  met: z.number(),
  durationSec: z.number().int().describe('落在這個區間的秒數；GPS 訊號中斷的時間併入最低區間'),
  kcal: z.number(),
});
export type KcalBreakdownRow = z.infer<typeof kcalBreakdownRowSchema>;

export const snapshotSchema = z.object({
  id: uuidSchema,
  reason: snapshotReasonSchema,
  computedAt: epochMsSchema,
  weightKgUsed: z.number(),
  kcal: z.number(),
  kcalByMet: z.record(z.string(), z.number()).describe('MET → 分鐘數'),
  kcalBreakdown: z
    .array(kcalBreakdownRowSchema)
    .describe('熱量明細：各速度區間一列，依區間順序（FR-KCAL-07、FR-DTL-02）；舊快照為空陣列'),
  intensityMinutes: z.record(z.string(), z.number()),
});

export const segmentSchema = z.object({
  idx: z.number().int(),
  startT: epochMsSchema,
  endT: epochMsSchema,
  durationSec: z.number().int(),
  distanceM: z.number(),
  ascentM: z.number(),
  avgSpeedMps: z.number(),
  status: segmentStatusSchema.describe(
    'idle、over_speed 的區段未計入；signal_lost 為 GPS 訊號中斷，以最低速度區間計入（FR-DTL-03、FR-REC-18）',
  ),
});

export const fieldChangeSchema = z.object({
  field: z.string(),
  before: z.unknown(),
  after: z.unknown(),
});

export const activityEditSchema = z.object({
  id: uuidSchema,
  editedAt: epochMsSchema,
  changes: z.array(fieldChangeSchema),
});

export const activityDetailResponseSchema = z.object({
  activity: activitySummarySchema.extend({
    timezone: z.string(),
    descentM: z.number().nullable(),
    maxSpeedMps: z.number().nullable(),
    tags: z.array(z.object({ id: uuidSchema, name: z.string() })).describe('FR-HIST-09'),
  }),
  snapshot: snapshotSchema.nullable(),
  segments: z.array(segmentSchema),
  edits: z.array(activityEditSchema).describe('新到舊（FR-DTL-04）'),
});
export type ActivityDetailResponse = z.infer<typeof activityDetailResponseSchema>;

// ---------- 標籤（FR-REC-15、FR-EDIT-12） ----------

export const tagSchema = z.object({ id: uuidSchema, name: z.string() });
export type Tag = z.infer<typeof tagSchema>;

export const tagListQuerySchema = z.object({
  q: z.string().optional().describe('名稱包含這段文字（不分英文大小寫）'),
});

export const tagListResponseSchema = z.object({ items: z.array(tagSchema) });
export type TagListResponse = z.infer<typeof tagListResponseSchema>;

export const createTagRequestSchema = z.object({ name: tagNameSchema });
export type CreateTagRequest = z.infer<typeof createTagRequestSchema>;

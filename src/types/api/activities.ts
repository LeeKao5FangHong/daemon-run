// /api/v1/activities 的請求與回應（FR-REC、FR-HIST、FR-DTL、FR-EDIT）。前後端共用。
// 回應不含任何努力值欄位（FR-EFF-05）。
import { z } from 'zod';

import {
  activitySourceSchema,
  activityTypeSchema,
  segmentStatusSchema,
  snapshotReasonSchema,
} from '../enums.ts';
import { epochMsSchema, localDateSchema, pageQuerySchema, uuidSchema } from './common.ts';

/** FR-REC-04：未滿 10 分鐘的紀錄不能儲存（ParamSet 的 minDurationSec） */
export const MIN_DURATION_SEC = 600;

const distanceMSchema = z.number().nonnegative().nullable();
const ascentMSchema = z.number().nonnegative().nullable();

// ---------- 寫入 ----------

export const createManualActivityRequestSchema = z.object({
  type: activityTypeSchema,
  startedAt: epochMsSchema,
  elapsedSec: z.number().int().positive().describe('時長（秒），至少 600'),
  distanceM: distanceMSchema.optional(),
  ascentM: ascentMSchema.optional(),
  note: z.string().nullable().optional(),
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
});

export const updateActivityRequestSchema = z.object({
  version: z.number().int().positive().describe('讀到的紀錄版本；已被改過時回傳 conflict'),
  changes: z
    .object({
      type: activityTypeSchema,
      startedAt: epochMsSchema,
      elapsedSec: z.number().int().positive(),
      distanceM: distanceMSchema,
      ascentM: ascentMSchema,
      note: z.string().nullable(),
    })
    .partial()
    .strict()
    .describe('只能改手動紀錄的時間、時長、距離、爬升；類型與備註每種紀錄都能改'),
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
]);
export type BrokenRecord = z.infer<typeof brokenRecordSchema>;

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
  badges: z.array(badgeGrantSchema),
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

export const activityListQuerySchema = pageQuerySchema.extend({
  type: activityTypeSchema.optional(),
  includeHidden: z.enum(['true', 'false']).optional().describe('"true" 時包含已隱藏的紀錄'),
});
export type ActivityListQuery = z.input<typeof activityListQuerySchema>;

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
});
export type ActivitySummary = z.infer<typeof activitySummarySchema>;

export const activityListResponseSchema = z.object({
  items: z.array(activitySummarySchema),
  nextCursor: z.string().nullable(),
});
export type ActivityListResponse = z.infer<typeof activityListResponseSchema>;

export const deletedActivitySchema = activitySummarySchema.extend({
  deletedAt: epochMsSchema,
  remainingDays: z.number().int().describe('還能還原的天數（FR-EDIT-08）'),
});
export type DeletedActivity = z.infer<typeof deletedActivitySchema>;

export const deletedActivityListResponseSchema = z.object({
  items: z.array(deletedActivitySchema),
});

export const snapshotSchema = z.object({
  id: uuidSchema,
  reason: snapshotReasonSchema,
  computedAt: epochMsSchema,
  weightKgUsed: z.number(),
  kcal: z.number(),
  kcalByMet: z.record(z.string(), z.number()).describe('熱量明細：各 MET 的小計（FR-DTL-02）'),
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
  status: segmentStatusSchema.describe('idle、over_speed 的區段未計入（FR-DTL-03）'),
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
  }),
  snapshot: snapshotSchema.nullable(),
  segments: z.array(segmentSchema),
  edits: z.array(activityEditSchema).describe('新到舊（FR-DTL-04）'),
});
export type ActivityDetailResponse = z.infer<typeof activityDetailResponseSchema>;

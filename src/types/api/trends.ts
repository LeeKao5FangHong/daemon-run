// /api/v1/trends 的請求與回應（FR-TRD-01..06；年見 AC-TRD-11）。前後端共用。
import { z } from 'zod';

import { activityTypeSchema } from '../enums.ts';
import { localDateSchema } from './common.ts';

export const trendSummaryQuerySchema = z.object({
  period: z.enum(['week', 'month', 'year']),
  anchorDate: localDateSchema.describe(
    '期間內的任一天；週為週一至週日，年為 1 月 1 日至 12 月 31 日',
  ),
});
export type TrendSummaryQuery = z.infer<typeof trendSummaryQuerySchema>;

export const periodTotalsSchema = z.object({
  from: localDateSchema.describe('加總範圍的第一天'),
  to: localDateSchema.describe(
    '加總範圍的最後一天；進行中的週期為今天，上期為同一天（沒有同一天時為上期最後一天）',
  ),
  kcal: z.number(),
  movingSec: z.number().int(),
  activityCount: z.number().int(),
  activeDays: z.number().int(),
  distanceMByType: z.partialRecord(activityTypeSchema, z.number()),
  // 資料庫還沒套用新版函式時沒有這一項，畫面就不顯示各類型的次數
  activityCountByType: z.partialRecord(activityTypeSchema, z.number().int()).optional(),
});

export const trendSummaryResponseSchema = z.object({
  current: periodTotalsSchema,
  previous: periodTotalsSchema.describe('上一個週期；本期進行中時只算到同一天'),
});
export type TrendSummaryResponse = z.infer<typeof trendSummaryResponseSchema>;

export const weeklyKcalQuerySchema = z.object({
  from: localDateSchema,
  to: localDateSchema,
});
export type WeeklyKcalQuery = z.infer<typeof weeklyKcalQuerySchema>;

export const weeklyKcalResponseSchema = z.object({
  weeks: z.array(
    z.object({
      weekStart: localDateSchema.describe('週一'),
      kcalByType: z.partialRecord(activityTypeSchema, z.number()),
      totalKcal: z.number(),
    }),
  ),
});
export type WeeklyKcalResponse = z.infer<typeof weeklyKcalResponseSchema>;

const recordValueSchema = z
  .object({ activityId: z.uuid(), value: z.number() })
  .nullable()
  .describe('沒有符合的紀錄時為 null');

export const typedRecordsSchema = z.object({
  longestDistance: recordValueSchema.describe('公尺'),
  longestDuration: recordValueSchema.describe('秒'),
  largestAscent: recordValueSchema.describe('公尺'),
  fastest5kRun: recordValueSchema.describe('5 公里所需秒數；只有跑步有'),
});

export const personalRecordsResponseSchema = z.object({
  longestDistance: recordValueSchema.describe('公尺'),
  longestDuration: recordValueSchema.describe('秒'),
  largestAscent: recordValueSchema.describe('公尺'),
  fastest5kRun: recordValueSchema.describe('5 公里所需秒數'),
  currentStreakWeeks: z.number().int(),
  longestStreakWeeks: z.number().int(),
  // 只算某一種運動的持續週數（暫定）；資料庫還沒套用新版函式時沒有，選單一類型就沿用全部類型的週數
  currentStreakWeeksByType: z.partialRecord(activityTypeSchema, z.number().int()).optional(),
  longestStreakWeeksByType: z.partialRecord(activityTypeSchema, z.number().int()).optional(),
  // 只算某一種運動的個人紀錄（暫定）；資料庫還沒套用新版函式時沒有，選單一類型時各項顯示「—」
  recordsByType: z.partialRecord(activityTypeSchema, typedRecordsSchema).optional(),
});
export type PersonalRecordsResponse = z.infer<typeof personalRecordsResponseSchema>;

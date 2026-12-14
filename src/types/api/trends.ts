// /api/v1/trends 的請求與回應（FR-TRD-01..06）。前後端共用。
import { z } from 'zod';

import { activityTypeSchema } from '../enums.ts';
import { localDateSchema } from './common.ts';

export const trendSummaryQuerySchema = z.object({
  period: z.enum(['week', 'month', 'year']),
  anchorDate: localDateSchema.describe('期間內的任一天；週為週一至週日'),
});
export type TrendSummaryQuery = z.infer<typeof trendSummaryQuerySchema>;

export const periodTotalsSchema = z.object({
  from: localDateSchema,
  to: localDateSchema,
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
  previous: periodTotalsSchema.describe('上一個同長度的期間'),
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

export const personalRecordsResponseSchema = z.object({
  longestDistance: recordValueSchema.describe('公尺'),
  longestDuration: recordValueSchema.describe('秒'),
  largestAscent: recordValueSchema.describe('公尺'),
  fastest5kRun: recordValueSchema.describe('5 公里所需秒數'),
  currentStreakWeeks: z.number().int(),
  longestStreakWeeks: z.number().int(),
});
export type PersonalRecordsResponse = z.infer<typeof personalRecordsResponseSchema>;

// /api/v1/me 的請求與回應：個人資料、頭像、刪除帳號、通知設定（FR-PROF、FR-ACC、FR-NOTI-04、05）。前後端共用。
import { z } from 'zod';

import {
  activityTypeSchema,
  notificationChannelSchema,
  notificationTypeSchema,
  unitSystemSchema,
} from '../enums.ts';
import { epochMsSchema } from './common.ts';

/** FR-AUTH-05、AC-PROF-04：體重 20–300 kg */
export const weightKgSchema = z.number().min(20).max(300).describe('體重（kg），20–300');

export const profileSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  nickname: z.string(),
  hasAvatar: z.boolean().describe('true 時可用 GET /api/v1/me/avatar 取得頭像'),
  weightKg: z.number(),
  birthYear: z.number().int().nullable(),
  timezone: z.string().describe('IANA 時區名稱，例如 Asia/Taipei'),
  unitSystem: unitSystemSchema,
  defaultActivityType: activityTypeSchema,
  weeklyGoalCount: z.number().int(),
  deletionRequestedAt: epochMsSchema.nullable().describe('不為 null 表示在 30 天待刪除期間'),
});
export type Profile = z.infer<typeof profileSchema>;

export const updateProfileRequestSchema = z
  .object({
    nickname: z.string().trim().min(1),
    weightKg: weightKgSchema,
    birthYear: z.number().int().min(1900).max(2100).nullable(),
    timezone: z.string().min(1),
    unitSystem: unitSystemSchema,
    defaultActivityType: activityTypeSchema,
    weeklyGoalCount: z.number().int().min(1).max(7),
  })
  .partial()
  .strict();
export type UpdateProfileRequest = z.infer<typeof updateProfileRequestSchema>;

/** multipart/form-data 的 file 欄位：JPG 或 PNG，最大 5 MB（FR-PROF-02） */
export const avatarUploadRequestSchema = z.object({
  file: z
    .any()
    .meta({ type: 'string', format: 'binary' })
    .describe('JPG 或 PNG，最大 5 MB；前端先裁成正方形'),
});

export const requestDeletionRequestSchema = z.object({ password: z.string().min(1) });
export type RequestDeletionRequest = z.infer<typeof requestDeletionRequestSchema>;

export const requestDeletionResponseSchema = z.object({
  deletionRequestedAt: epochMsSchema,
  deletionScheduledAt: epochMsSchema.describe('申請後 30 天'),
});
export type RequestDeletionResponse = z.infer<typeof requestDeletionResponseSchema>;

export const cancelDeletionResponseSchema = z.object({
  cancelled: z.boolean().describe('false 表示原本就不在待刪除期間'),
});

export const notificationTypePrefSchema = z.object({
  enabled: z.boolean(),
  channels: z.array(notificationChannelSchema),
});

export const notificationPrefsSchema = z.object({
  typePrefs: z
    .partialRecord(notificationTypeSchema, notificationTypePrefSchema)
    .describe('沒有列出的類型用預設值；account_security 固定開啟（FR-NOTI-04）'),
  quietStart: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .nullable()
    .describe('勿擾開始 HH:mm；與 quietEnd 同時為 null 或同時有值'),
  quietEnd: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .nullable(),
  workoutReminders: z.array(
    z.object({
      weekday: z.number().int().min(0).max(6).describe('0 為星期日'),
      time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    }),
  ),
});
export type NotificationPrefs = z.infer<typeof notificationPrefsSchema>;

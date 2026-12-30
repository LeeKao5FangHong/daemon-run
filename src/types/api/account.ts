// /api/v1/me 的請求與回應：建立角色、個人資料、刪除帳號、通知設定（FR-AUTH-02、FR-PROF、FR-ACC、FR-NOTI-04、05）。前後端共用。
import { z } from 'zod';

import {
  activityTypeSchema,
  genderSchema,
  notificationChannelSchema,
  notificationTypeSchema,
  unitSystemSchema,
} from '../enums.ts';
import { epochMsSchema, localDateSchema, nicknameSchema } from './common.ts';
import { consentInputSchema } from './consents.ts';

/** FR-AUTH-05、AC-PROF-03：體重 20–200 kg */
export const weightKgSchema = z.number().min(20).max(200).describe('體重（kg），20–200');

/** FR-AUTH-05、AC-PROF-03：身高 100–250 cm */
export const heightCmSchema = z.number().min(100).max(250).describe('身高（cm），100–250');

/** FR-PROF-06：每日運動目標 5–180 分鐘、5 的倍數 */
export const dailyGoalMinutesSchema = z
  .number()
  .int()
  .min(5)
  .max(180)
  .multipleOf(5)
  .describe('每日運動目標（分鐘），5–180 且為 5 的倍數');

/** FR-PROF-07：每週目標 1–7 天 */
export const weeklyGoalCountSchema = z.number().int().min(1).max(7).describe('每週目標天數，1–7');

export const profileSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  nickname: z.string(),
  weightKg: z.number(),
  gender: genderSchema.nullable().describe('改版前建立的舊帳號可能為 null'),
  heightCm: z.number().nullable().describe('改版前建立的舊帳號可能為 null'),
  timezone: z.string().describe('IANA 時區名稱，例如 Asia/Taipei'),
  unitSystem: unitSystemSchema,
  defaultActivityType: activityTypeSchema,
  dailyGoalMinutes: dailyGoalMinutesSchema
    .nullable()
    .describe('今天生效的每日運動目標（分鐘）；null 表示沒有設定，新使用者為 null'),
  weeklyGoalCount: weeklyGoalCountSchema.describe('本週生效的每週目標天數；新使用者為 1'),
  pendingDailyGoal: z
    .object({
      minutes: dailyGoalMinutesSchema.nullable().describe('null 表示取消目標'),
      effectiveFrom: localDateSchema.describe('生效日（使用者時區）'),
    })
    .nullable()
    .describe('還沒生效的每日目標修改（FR-PROF-08）；沒有時為 null'),
  pendingWeeklyGoal: z
    .object({
      count: weeklyGoalCountSchema,
      effectiveFrom: localDateSchema.describe('生效週的週一（使用者時區）'),
    })
    .nullable()
    .describe('還沒生效的每週目標修改（FR-PROF-08）；沒有時為 null'),
  isFirstDailyGoal: z.boolean().describe('從沒設定過每日目標：下一次設定立即生效（FR-PROF-08）'),
  isFirstWeeklyGoal: z.boolean().describe('從沒改過每週目標：下一次修改當週生效（FR-PROF-07）'),
  deletionRequestedAt: epochMsSchema.nullable().describe('不為 null 表示在 30 天待刪除期間'),
});
export type Profile = z.infer<typeof profileSchema>;

export const updateProfileRequestSchema = z
  .object({
    nickname: nicknameSchema,
    weightKg: weightKgSchema,
    gender: genderSchema,
    heightCm: heightCmSchema,
    timezone: z.string().min(1),
    unitSystem: unitSystemSchema,
    defaultActivityType: activityTypeSchema,
    dailyGoalMinutes: dailyGoalMinutesSchema.nullable().describe('null 表示取消目標'),
    weeklyGoalCount: weeklyGoalCountSchema,
  })
  .partial()
  .strict();
export type UpdateProfileRequest = z.infer<typeof updateProfileRequestSchema>;

/** 註冊第二步「建立角色」（FR-AUTH-02、FR-AUTH-13）；暱稱沿用第一步 */
export const createProfileRequestSchema = z.object({
  gender: genderSchema,
  heightCm: heightCmSchema,
  weightKg: weightKgSchema,
  timezone: z.string().min(1).describe('IANA 時區名稱，前端自動帶入'),
  consents: z
    .array(consentInputSchema)
    .max(3)
    .optional()
    .describe('勾選同意的條款與版本（FR-AUTH-23）；沒帶時照樣建立，之後由同意畫面補問'),
});
export type CreateProfileRequest = z.infer<typeof createProfileRequestSchema>;

export const requestDeletionRequestSchema = z.object({
  password: z
    .string()
    .min(1)
    .optional()
    .describe('有設密碼的帳號必填；沒有密碼的帳號不用，改看 5 分鐘內是否重新用 Google 登入確認'),
});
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
    .describe('沒有列出的類型用預設值；account_security、gem_purchase 固定開啟（FR-NOTI-04）'),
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

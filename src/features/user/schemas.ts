import { z } from 'zod';

import { zhTW } from '@/locales/zh-TW';
import { ACTIVITY_TYPES } from '@/types/activity';
import { GENDERS, UNIT_SYSTEMS } from '@/types/user';

// 個人資料與偏好的驗證規則（FR-PROF-01、06，AC-PROF-03）。表單與 API 共用。
// 體重一律以 kg 驗證；英制輸入由 WeightInput 換回 kg 後再檢查。

const messages = zhTW.user.validation;

export const WEIGHT_KG_MIN = 20;
export const WEIGHT_KG_MAX = 200;
export const HEIGHT_CM_MIN = 100;
export const HEIGHT_CM_MAX = 250;
export const WEEKLY_GOAL_MIN = 1;
export const WEEKLY_GOAL_MAX = 7;

export const genderSchema = z.enum(GENDERS, { error: messages.genderRequired });
export const unitSystemSchema = z.enum(UNIT_SYSTEMS);
export const activityTypeSchema = z.enum(ACTIVITY_TYPES);

// 空白或非數字（NaN）也顯示範圍提示
const rangeNumber = (min: number, max: number, message: string) =>
  z.number({ error: message }).min(min, message).max(max, message);

export const profileFormSchema = z.object({
  nickname: z.string().trim().min(1, messages.nicknameRequired),
  gender: genderSchema,
  heightCm: rangeNumber(HEIGHT_CM_MIN, HEIGHT_CM_MAX, messages.heightRange),
  weightKg: rangeNumber(WEIGHT_KG_MIN, WEIGHT_KG_MAX, messages.weightRange),
  timezone: z.string().min(1, messages.timezoneRequired),
});
export type ProfileFormValues = z.infer<typeof profileFormSchema>;

export const preferencesFormSchema = z.object({
  unitSystem: unitSystemSchema,
  defaultActivityType: activityTypeSchema,
  weeklyGoalCount: rangeNumber(WEEKLY_GOAL_MIN, WEEKLY_GOAL_MAX, messages.weeklyGoalRange).int(
    messages.weeklyGoalRange,
  ),
});
export type PreferencesFormValues = z.infer<typeof preferencesFormSchema>;

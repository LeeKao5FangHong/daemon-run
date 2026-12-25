import { z } from 'zod';

import { zhTW } from '@/locales/zh-TW';
import { charCount, MAX_NICKNAME_LENGTH } from '@/types/api/common';
import { activityTypeSchema, unitSystemSchema } from '@/types/enums';
import { genderSchema as genderValuesSchema } from '@/types/enums';

// 個人資料與偏好的驗證規則（FR-PROF-01、06，AC-PROF-03）。表單與 API 共用。
// 體重一律以 kg 驗證；英制輸入由 WeightInput 換回 kg 後再檢查。

const messages = zhTW.user.validation;

export const WEIGHT_KG_MIN = 20;
export const WEIGHT_KG_MAX = 200;
export const HEIGHT_CM_MIN = 100;
export const HEIGHT_CM_MAX = 250;
export const WEEKLY_GOAL_MIN = 1;
export const WEEKLY_GOAL_MAX = 7;
// 每日運動目標（FR-PROF-06）：10–60 分鐘，每次調整 5 分鐘（規格寫 5–180，依產品決定收窄；後端尚未跟著改）
export const DAILY_GOAL_MIN = 10;
export const DAILY_GOAL_MAX = 60;
export const DAILY_GOAL_STEP = 5;
export const DAILY_GOAL_PRESETS = [15, 30, 45, 60] as const;

// 暱稱：不可為空、最多 20 字（暫定，與 API 的 nicknameSchema 相同上限）
const nicknameField = z
  .string()
  .trim()
  .min(1, messages.nicknameRequired)
  .refine((value) => charCount(value) <= MAX_NICKNAME_LENGTH, messages.nicknameTooLong);

export const genderSchema = z.enum(genderValuesSchema.options, { error: messages.genderRequired });

// 空白或非數字（NaN）也顯示範圍提示
const rangeNumber = (min: number, max: number, message: string) =>
  z.number({ error: message }).min(min, message).max(max, message);

export const profileFormSchema = z.object({
  nickname: nicknameField,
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

// 註冊與登入的驗證規則（FR-AUTH-05，AC-AUTH-01、02、04）
const authMessages = zhTW.auth.validation;

export const PASSWORD_MIN_LENGTH = 8;

const hasLetterAndDigit = (password: string) => /[A-Za-z]/.test(password) && /\d/.test(password);

// 長度不足或缺英文、數字時都顯示同一句（設計稿 30_Register_Error）
export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, authMessages.passwordRule)
  .refine(hasLetterAndDigit, authMessages.passwordRule);

export type PasswordRuleChecks = {
  minLength: boolean;
  letterAndDigit: boolean;
  match: boolean;
};

// 密碼規則清單逐項顯示是否符合，與 passwordSchema 用同一組規則
export function checkPasswordRules(password: string, confirmPassword: string): PasswordRuleChecks {
  return {
    minLength: password.length >= PASSWORD_MIN_LENGTH,
    letterAndDigit: hasLetterAndDigit(password),
    match: confirmPassword !== '' && password === confirmPassword,
  };
}

export const registerAccountSchema = z
  .object({
    nickname: nicknameField,
    email: z.email(authMessages.emailInvalid),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: authMessages.passwordMismatch,
    // 其他欄位還沒填好時也要檢查兩次密碼是否一致
    when: ({ value }) => {
      const { password, confirmPassword } = value as Record<string, unknown>;
      return typeof password === 'string' && typeof confirmPassword === 'string';
    },
  });
export type RegisterAccountFormValues = z.infer<typeof registerAccountSchema>;

// 登入只檢查有沒有填；格式與帳密是否正確由後端判斷，錯誤訊息不透露帳號是否存在（NFR-AUTH-02）
export const loginSchema = z.object({
  email: z.string().trim().min(1, authMessages.emailRequired),
  password: z.string().min(1, authMessages.passwordRequired),
});
export type LoginFormValues = z.infer<typeof loginSchema>;

// 忘記密碼：信箱格式與註冊相同（FR-AUTH-09）
export const forgotPasswordSchema = z.object({
  email: z.email(authMessages.emailInvalid),
});
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

// 設定新密碼：規則與註冊相同（FR-AUTH-05、10）
export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: authMessages.passwordMismatch,
  });
export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

// 修改密碼（FR-ACC-01、NFR-ACC-01）：新密碼規則同註冊；不能和目前密碼相同（39-account-management Open question 1，暫定）
const accountMessages = zhTW.user.account;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, accountMessages.currentPasswordRequired),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: authMessages.passwordMismatch,
  })
  .refine((values) => values.newPassword !== values.currentPassword, {
    path: ['newPassword'],
    message: accountMessages.samePassword,
  });
export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;

// 建立角色：與個人資料用同一組範圍（FR-AUTH-02、05，AC-AUTH-04）；時區由瀏覽器帶入，不在表單驗證
export const registerProfileSchema = profileFormSchema.pick({
  gender: true,
  heightCm: true,
  weightKg: true,
});
export type RegisterProfileFormValues = z.infer<typeof registerProfileSchema>;

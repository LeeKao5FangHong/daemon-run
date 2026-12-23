// 好友系統（docs/specs/09-friend/friend.md）的資料型別與常數。前後端共用，後端完成後直接使用。
// 規格沒寫死的數值標「暫定」，見 PR #223。
import { z } from 'zod';

import { activityTypeSchema } from '../enums.ts';
import { epochMsSchema, uuidSchema } from './common.ts';

/** 以 Unicode 字元計算長度（emoji 算一個字） */
const charCount = (value: string) => [...value].length;

/** 邀請碼建立後 30 分鐘內有效（使用者決定，FR-FRND-01） */
export const INVITE_VALID_MS = 30 * 60 * 1000;
/** 邀請碼長度（暫定，8 碼英數字，排除容易混淆的字元） */
export const INVITE_CODE_LENGTH = 8;
/** 邀請碼可用字元：排除 0、O、1、I、L */
export const INVITE_CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
/** 好友人數上限（暫定） */
export const MAX_FRIENDS = 50;
/** 好友備註最多 20 字（暫定，以 Unicode 字元計） */
export const MAX_REMARK_LENGTH = 20;
/** 提示小窗自動收起的時間（暫定） */
export const NUDGE_TOAST_MS = 5000;

/** 展示項目：可以顯示或隱藏、可以排順序（吉祥物頭像與名稱固定顯示，不在其中） */
export const displayKeySchema = z.enum(['character', 'lastSeen', 'badges', 'activeDays']);
export type DisplayKey = z.infer<typeof displayKeySchema>;

export const displayItemSchema = z.object({ key: displayKeySchema, visible: z.boolean() });
export type DisplayItem = z.infer<typeof displayItemSchema>;

/** 預設順序（暫定）：角色展示、上線狀態、徽章持有數、累積運動日，全部顯示 */
export const DEFAULT_DISPLAY_ITEMS: readonly DisplayItem[] = [
  { key: 'character', visible: true },
  { key: 'lastSeen', visible: true },
  { key: 'badges', visible: true },
  { key: 'activeDays', visible: true },
];

/** 個人狀態：展示的運動類型與各項目的顯示與順序（FR-FRND-15..18） */
export const profileDisplaySchema = z.object({
  activityType: activityTypeSchema,
  items: z
    .array(displayItemSchema)
    .length(DEFAULT_DISPLAY_ITEMS.length)
    .refine((items) => new Set(items.map((item) => item.key)).size === items.length, {
      message: '展示項目不可重複',
    }),
});
export type ProfileDisplay = z.infer<typeof profileDisplaySchema>;

/** 上線狀態只給區間，不給確切時間（FR-FRND-09，切點暫定） */
export const lastSeenBucketSchema = z.enum(['today', 'within3days', 'longAgo', 'never']);
export type LastSeenBucket = z.infer<typeof lastSeenBucketSchema>;

/** 好友備註：去掉前後空白後最多 20 字；空字串代表刪除備註 */
export const remarkSchema = z
  .string()
  .trim()
  .refine((value) => charCount(value) <= MAX_REMARK_LENGTH)
  .describe('最多 20 字，空字串代表刪除');

/** 造型的 id（對應角色模組的 CharacterLook），null 為不佩戴 */
export const friendLookSchema = z.object({
  colorId: z.string(),
  faceId: z.string().nullable(),
  hatId: z.string().nullable(),
  accessoryId: z.string().nullable(),
});
export type FriendLook = z.infer<typeof friendLookSchema>;

/**
 * 好友卡片。後端依對方的展示設定過濾：隱藏的項目對應的欄位不會出現（NFR-FRND-01）。
 * items 只含「顯示」的項目，順序即對方排好的順序。
 */
export const friendSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  /** 自己替這位好友取的備註，沒有為 null；只有自己看得到 */
  remark: z.string().nullable(),
  /** 吉祥物頭像用的造型；頭像固定顯示 */
  look: friendLookSchema,
  /** 對方展示的運動類型，累積運動日依它計算 */
  activityType: activityTypeSchema,
  items: z.array(displayKeySchema),
  lastSeen: lastSeenBucketSchema.optional(),
  badgeCount: z.number().int().nonnegative().optional(),
  activeDays: z.number().int().nonnegative().optional(),
});
export type Friend = z.infer<typeof friendSchema>;

export const blockedUserSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  remark: z.string().nullable(),
  look: friendLookSchema,
});
export type BlockedUser = z.infer<typeof blockedUserSchema>;

export const inviteSchema = z.object({
  code: z.string().length(INVITE_CODE_LENGTH),
  expiresAt: epochMsSchema,
});
export type Invite = z.infer<typeof inviteSchema>;

/** 使用邀請碼失敗的原因；對使用者一律顯示同一句，不說明是哪一種（FR-FRND-03） */
export type RedeemFailure = 'invalid' | 'self' | 'already_friend' | 'blocked_by_me' | 'full';

export type NudgeResult = 'sent' | 'already_nudged';

/** 被提醒時收到的資料，提示小窗用 */
export type IncomingNudge = { id: string; fromName: string; fromLook: FriendLook };

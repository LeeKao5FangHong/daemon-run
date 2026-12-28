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
/** 好友 UID：9 碼數字，每人固定一組（加好友改版） */
export const FRIEND_UID_LENGTH = 9;
/** 好友人數上限（暫定） */
export const MAX_FRIENDS = 50;
/** 好友備註最多 20 字（暫定，以 Unicode 字元計） */
export const MAX_REMARK_LENGTH = 20;

/** 展示項目：可以顯示或隱藏、可以排順序（吉祥物頭像與名稱固定顯示，不在其中） */
export const displayKeySchema = z.enum([
  'character',
  'outfits',
  'badges',
  'badgeShowcase',
  'activeDays',
]);
export type DisplayKey = z.infer<typeof displayKeySchema>;

export const displayItemSchema = z.object({ key: displayKeySchema, visible: z.boolean() });
export type DisplayItem = z.infer<typeof displayItemSchema>;

/** 預設順序（暫定）：角色展示、服飾數量、徽章持有數、累積運動日，全部顯示（上線狀態固定顯示，不在其中） */
export const DEFAULT_DISPLAY_ITEMS: readonly DisplayItem[] = [
  { key: 'character', visible: true },
  { key: 'outfits', visible: true },
  { key: 'badges', visible: true },
  { key: 'badgeShowcase', visible: true },
  { key: 'activeDays', visible: true },
];

/** 徽章展示最多選幾枚 */
export const MAX_SHOWCASE_BADGES = 5;

/** 展示場景的時段：白天、傍晚、晚上（和計時頁的背景時段同名） */
export const scenePeriodSchema = z.enum(['day', 'dusk', 'night']);
export type ScenePeriod = z.infer<typeof scenePeriodSchema>;

/** 個人狀態：展示的運動類型與各項目的顯示與順序（FR-FRND-15..18） */
export const profileDisplaySchema = z.object({
  activityType: activityTypeSchema,
  /** 展示場景的時段，沒設定就是白天 */
  period: scenePeriodSchema.default('day'),
  /** 徽章展示：自己挑的徽章（已取得的），最多 5 枚，依選取順序排 */
  showcaseBadgeIds: z.array(z.string()).max(MAX_SHOWCASE_BADGES).default([]),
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
  sockId: z.string().nullable().default(null),
  specialId: z.string().nullable().default(null),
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
  /** 對方展示場景的時段 */
  period: scenePeriodSchema,
  items: z.array(displayKeySchema),
  lastSeen: lastSeenBucketSchema.optional(),
  outfitCount: z.number().int().nonnegative().optional(),
  showcaseBadgeIds: z.array(z.string()).max(MAX_SHOWCASE_BADGES).optional(),
  badgeCount: z.number().int().nonnegative().optional(),
  activeDays: z.number().int().nonnegative().optional(),
  /** 自己標成最愛（星星）；只有自己看得到（暫定） */
  isFavorite: z.boolean(),
  /** 今天已經催過這位好友（一天一次） */
  isNudgedToday: z.boolean(),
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

/** 我的好友 UID */
export const friendUidResponseSchema = z.object({ uid: z.string().length(FRIEND_UID_LENGTH) });
export type FriendUidResponse = z.infer<typeof friendUidResponseSchema>;

export const friendUidRequestSchema = z.object({
  uid: z.string().trim().min(1).max(64).describe('對方的 UID；不分大小寫'),
});

/** 用 UID 找到的人：預覽暱稱與造型，確認後才送出邀請 */
export const uidPreviewSchema = z.object({ name: z.string(), look: friendLookSchema });
export type UidPreview = z.infer<typeof uidPreviewSchema>;

/**
 * 我和對方目前的關係：none 可以送邀請；friend 已是好友；requested 我已送出邀請、等對方同意；
 * incoming 對方已經邀請我（再送邀請會直接成為好友）
 */
export const uidRelationSchema = z.enum(['none', 'friend', 'requested', 'incoming']);
export type UidRelation = z.infer<typeof uidRelationSchema>;

export const uidLookupResponseSchema = z.object({
  preview: uidPreviewSchema,
  relation: uidRelationSchema,
});
export type UidLookup = z.infer<typeof uidLookupResponseSchema>;

/** requested 邀請已送出；friends 對方先邀請了我，所以直接成為好友 */
export const sendRequestResponseSchema = z.object({ result: z.enum(['requested', 'friends']) });
export type SendRequestResult = z.infer<typeof sendRequestResponseSchema>['result'];

/** 收到的好友邀請 */
export const friendRequestSchema = z.object({
  id: uuidSchema,
  fromName: z.string(),
  fromLook: friendLookSchema,
  createdAt: epochMsSchema,
});
export type FriendRequest = z.infer<typeof friendRequestSchema>;
export const friendRequestListResponseSchema = z.object({ items: z.array(friendRequestSchema) });

/** 使用邀請碼失敗的原因；對使用者一律顯示同一句，不說明是哪一種（FR-FRND-03） */
export type RedeemFailure = 'invalid' | 'self' | 'already_friend' | 'blocked_by_me' | 'full';

export type NudgeResult = 'sent' | 'already_nudged';

/** 被提醒時收到的資料，提示小窗用 */
export type IncomingNudge = {
  id: string;
  fromName: string;
  /** 我替對方取的備註；沒有是 null，小窗顯示成「名稱（備註）」 */
  fromRemark: string | null;
  fromLook: FriendLook;
};

// ───────────────────────── /api/v1/friends 端點的請求與回應（#228） ─────────────────────────

export const friendListResponseSchema = z.object({ items: z.array(friendSchema) });
export const blockedListResponseSchema = z.object({ items: z.array(blockedUserSchema) });

/** 目前有效的邀請碼；沒有或已過期是 null */
export const inviteResponseSchema = z.object({ invite: inviteSchema.nullable() });

export const redeemInviteRequestSchema = z.object({
  code: z.string().trim().min(1).max(32).describe('對方給的邀請碼；不分大小寫'),
});

export const friendRemarkRequestSchema = z.object({ remark: remarkSchema });
export const friendFavoriteRequestSchema = z.object({ isFavorite: z.boolean() });

export const nudgeResponseSchema = z.object({ result: z.enum(['sent', 'already_nudged']) });

export const incomingNudgeSchema = z.object({
  id: uuidSchema,
  fromName: z.string(),
  fromRemark: z.string().nullable(),
  fromLook: friendLookSchema,
});
export const incomingNudgesResponseSchema = z.object({ items: z.array(incomingNudgeSchema) });

/** 好友看到的自己的數值（編輯個人狀態時預覽用） */
export const myStatsSchema = z.object({
  outfitCount: z.number().int().nonnegative(),
  badgeCount: z.number().int().nonnegative(),
  activeDays: z.object({
    walk: z.number().int().nonnegative(),
    run: z.number().int().nonnegative(),
    ride: z.number().int().nonnegative(),
  }),
});
export type MyStatsResponse = z.infer<typeof myStatsSchema>;

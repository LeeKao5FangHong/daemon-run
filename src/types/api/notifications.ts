// /api/v1/notifications 與 /api/v1/badges 的請求與回應（FR-NOTI-01..03、FR-BADGE-01..03）。前後端共用。
import { z } from 'zod';

import { activityTypeSchema, badgeCategorySchema, notificationTypeSchema } from '../enums.ts';
import { epochMsSchema, pageQuerySchema } from './common.ts';
import { friendLookSchema } from './friends.ts';

export const notificationListQuerySchema = pageQuerySchema;
export type NotificationListQuery = z.infer<typeof notificationListQuerySchema>;

/** 通知左側要顯示的圖示資料；沒有時依通知類型顯示預設圖示 */
export const notificationIconSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('device'), device: z.enum(['desktop', 'mobile']) }),
  z.object({ kind: z.literal('password') }),
  z.object({
    kind: z.literal('friend'),
    /** 好友的使用者 id；畫面優先用好友清單裡目前的造型 */
    friendId: z.string().optional(),
    /** 建立通知當下的造型，找不到好友時用 */
    look: friendLookSchema,
  }),
  z.object({ kind: z.literal('badge'), iconUrl: z.string() }),
]);
export type NotificationIcon = z.infer<typeof notificationIconSchema>;

export const notificationSchema = z.object({
  id: z.uuid(),
  type: notificationTypeSchema,
  title: z.string(),
  body: z.string(),
  link: z.string().nullable().describe('點擊後前往的前端路徑'),
  icon: notificationIconSchema
    .nullable()
    .optional()
    .describe('左側圖示的資料：新裝置登入的裝置種類、好友的造型、徽章圖等'),
  createdAt: epochMsSchema,
  readAt: epochMsSchema.nullable(),
});
export type Notification = z.infer<typeof notificationSchema>;

export const notificationListResponseSchema = z.object({
  items: z.array(notificationSchema),
  nextCursor: z.string().nullable(),
  unreadCount: z.number().int().describe('導覽列鈴鐺的未讀數'),
});
export type NotificationListResponse = z.infer<typeof notificationListResponseSchema>;

export const unsubscribeRequestSchema = z.object({
  token: z.string().min(1).describe('每週摘要信退訂連結裡的一次性 token'),
});
export type UnsubscribeRequest = z.infer<typeof unsubscribeRequestSchema>;

export const unsubscribeResponseSchema = z.object({
  email: z.string().describe('遮罩後的信箱，例如 so***@example.com'),
});
export type UnsubscribeResponse = z.infer<typeof unsubscribeResponseSchema>;

export const badgeListQuerySchema = z.object({
  q: z.string().optional().describe('依名稱搜尋（FR-BADGE-02）'),
});

export const badgeSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string().describe('介紹與取得條件'),
  iconUrl: z.string(),
  category: badgeCategorySchema,
  earnedAt: epochMsSchema.nullable().describe('null 表示尚未取得'),
  progress: z.number().nullable().describe('目前進度；還沒有判斷過時為 null'),
  target: z.number().nullable().describe('取得門檻，取自徽章規則'),
  unit: z
    .enum(['km', 'kcal', 'min', 'times', 'days', 'weeks', 'items'])
    .nullable()
    .describe('progress 與 target 的單位'),
  activityType: activityTypeSchema
    .nullable()
    .describe('規則指定的運動類型；null 表示不限運動類型。前端依此分區（列表分區）'),
});
export type Badge = z.infer<typeof badgeSchema>;

export const badgeListResponseSchema = z.object({ items: z.array(badgeSchema) });
export type BadgeListResponse = z.infer<typeof badgeListResponseSchema>;

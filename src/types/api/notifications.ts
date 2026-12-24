// /api/v1/notifications 與 /api/v1/badges 的請求與回應（FR-NOTI-01..03、FR-BADGE-01..03）。前後端共用。
import { z } from 'zod';

import { activityTypeSchema, badgeCategorySchema, notificationTypeSchema } from '../enums.ts';
import { epochMsSchema, pageQuerySchema } from './common.ts';
import { friendLookSchema } from './friends.ts';

export const notificationListQuerySchema = pageQuerySchema;
export type NotificationListQuery = z.infer<typeof notificationListQuerySchema>;

export const notificationSchema = z.object({
  id: z.uuid(),
  type: notificationTypeSchema,
  title: z.string(),
  body: z.string(),
  link: z.string().nullable().describe('點擊後前往的前端路徑'),
  createdAt: epochMsSchema,
  readAt: epochMsSchema.nullable(),
  fromLook: friendLookSchema
    .nullable()
    .default(null)
    .describe('觸發這則通知的好友的造型（好友催促）；其他通知是 null'),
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

// /api/v1/notifications 與 /api/v1/badges 的請求與回應（FR-NOTI-01..03、FR-BADGE-01..03）。前後端共用。
import { z } from 'zod';

import { badgeCategorySchema, notificationTypeSchema } from '../enums.ts';
import { epochMsSchema, pageQuerySchema } from './common.ts';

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
});
export type Notification = z.infer<typeof notificationSchema>;

export const notificationListResponseSchema = z.object({
  items: z.array(notificationSchema),
  nextCursor: z.string().nullable(),
  unreadCount: z.number().int().describe('導覽列鈴鐺的未讀數'),
});
export type NotificationListResponse = z.infer<typeof notificationListResponseSchema>;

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
  progress: z.number().nullable().describe('目前進度；徽章規則（#38）完成前為 null'),
});
export type Badge = z.infer<typeof badgeSchema>;

export const badgeListResponseSchema = z.object({ items: z.array(badgeSchema) });
export type BadgeListResponse = z.infer<typeof badgeListResponseSchema>;
